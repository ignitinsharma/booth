"""Message directory parity with the previous per-person relationship loads."""
from sqlalchemy.orm import Session

from app.models import User
from app.services import message_policy
from tests.conftest import make_client
from tests.test_stats_parity import statement_count
from tests.test_tenant_isolation import other_tenant  # noqa: F401  (shared tenant fixture)


def legacy_directory_for(_db: Session, viewer: User) -> list[dict]:
    if viewer.organisation is None:
        return []
    return [
        {"id": person.id, "name": person.name, "phone": person.phone,
         "role": person.role.value, "booths": person.booth_numbers}
        for person in sorted(viewer.organisation.users, key=lambda person: (person.name, person.id))
        if message_policy.can_message(viewer, person)
    ]


def test_directory_matches_previous_for_roles_and_tenants(
        admin, leader, field, other_tenant, monkeypatch, pytestconfig):
    tenant = other_tenant
    tenant_client = make_client(tenant["field"].phone)
    for name, client in (("admin", admin), ("leader", leader), ("field", field),
                         ("tenant field", tenant_client)):
        assert client.get("/api/v1/me").status_code == 200
        with monkeypatch.context() as patch:
            patch.setattr(message_policy, "directory_for", legacy_directory_for)
            with statement_count() as before:
                old = client.get("/api/v1/messages/directory")
        with statement_count() as after:
            new = client.get("/api/v1/messages/directory")
        assert old.status_code == new.status_code == 200
        assert new.json() == old.json()
        assert after[0] <= before[0]
        pytestconfig.pluginmanager.get_plugin("terminalreporter").write_line(
            f"directory {name}: {before[0]} -> {after[0]} statements")
        if client is tenant_client:
            assert all(person["id"] in {tenant["admin"].id, tenant["field"].id}
                       for person in new.json()["people"])

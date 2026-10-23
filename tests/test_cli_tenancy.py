import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app import cli
from app.models import Base, Organisation, Role, User


@pytest.mark.parametrize("legacy_exists", [False, True])
def test_create_admin_never_adds_another_admin_to_a_tenant(tmp_path, monkeypatch, legacy_exists):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'booth.sqlite'}")
    Base.metadata.create_all(engine)
    sessions = sessionmaker(engine)

    with sessions() as db:
        tenant = Organisation(name="New workspace", is_tenant=True)
        db.add(User(name="First admin", phone="9000000001", role=Role.admin,
                    password_hash="test-hash", organisation=tenant))
        if legacy_exists:
            db.add(Organisation(name="Legacy campaign", is_tenant=False))
        db.commit()
        tenant_id = tenant.id

    monkeypatch.setattr(cli, "SessionLocal", sessions)
    monkeypatch.setattr(cli.getpass, "getpass", lambda _prompt: "password123")
    monkeypatch.setattr(cli, "hash_password", lambda _password: "test-hash")

    cli.create_admin("CLI admin", "9000000002", "cli@example.com")

    with sessions() as db:
        tenant_admins = db.scalars(select(User).where(User.organisation_id == tenant_id,
                                                     User.role == Role.admin)).all()
        new_admin = db.scalar(select(User).where(User.email == "cli@example.com"))
        assert len(tenant_admins) == 1
        assert new_admin is not None
        assert new_admin.organisation_id != tenant_id
        assert new_admin.organisation is not None
        assert new_admin.organisation.is_tenant is False

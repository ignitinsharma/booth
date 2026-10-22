"""The ticket → complete → attach lifecycle and the server-mode fallback (AWS.md §8, §12)."""
import io

import pytest
from botocore.exceptions import ClientError
from sqlalchemy import select

from app.config import settings
from app.models import Booth, Issue, Task, TaskEvent, Upload, User
from app.services import uploads
from tests.conftest import FIELD, FIELD2, make_client

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 24
WEBM = b"\x1aE\xdf\xa3" + b"\x00" * 24


class FakeS3:
    """Just enough of boto3's client for the upload flow."""

    def __init__(self):
        self.objects = {}

    def generate_presigned_post(self, **kw):
        return {"url": "https://s3.test/bucket", "fields": {"key": kw["Key"], **kw["Fields"]}}

    def generate_presigned_url(self, operation, Params, ExpiresIn):
        return f"https://signed.test/{Params['Key']}"

    def _missing(self, code):
        raise ClientError({"Error": {"Code": code, "Message": code}}, "op")

    def head_object(self, Bucket, Key):
        if Key not in self.objects:
            self._missing("404")
        obj = self.objects[Key]
        return {"ContentLength": len(obj["body"]), "ContentType": obj["ctype"], "Metadata": obj["meta"]}

    def get_object(self, Bucket, Key, Range=None):
        if Key not in self.objects:
            self._missing("NoSuchKey")
        return {"Body": io.BytesIO(self.objects[Key]["body"][:32])}

    def copy_object(self, Bucket, Key, CopySource, **kw):
        src = self.objects[CopySource["Key"]]
        self.objects[Key] = {"body": src["body"], "ctype": kw["ContentType"], "meta": kw["Metadata"]}

    def delete_object(self, Bucket, Key):
        self.objects.pop(Key, None)


@pytest.fixture
def field2():
    return make_client(FIELD2)


@pytest.fixture
def s3(monkeypatch):
    fake = FakeS3()
    monkeypatch.setattr(uploads, "s3_client", lambda: fake)
    monkeypatch.setattr(settings, "s3_bucket", "test-bucket")
    monkeypatch.setattr(settings, "s3_access_key_id", "test-key")
    monkeypatch.setattr(settings, "s3_secret_access_key", "test-secret")
    monkeypatch.setattr(settings, "upload_mode", "direct")
    return fake


def _user(db, phone=FIELD):
    return db.scalar(select(User).where(User.phone == phone))


def _ticket(client, *, purpose="task_photo", task_id=None, booth_id=None, ctype="image/png", size=len(PNG)):
    return client.post_json("/api/v1/uploads/ticket", {
        "purpose": purpose, "content_type": ctype, "size": size,
        "task_id": task_id, "booth_id": booth_id})


def _send(client, s3, *, purpose="task_photo", task_id=None, booth_id=None, data=PNG,
          ctype="image/png", meta_override=None):
    r = _ticket(client, purpose=purpose, task_id=task_id, booth_id=booth_id, ctype=ctype, size=len(data))
    assert r.status_code == 200, r.text
    t = r.json()
    key = t["fields"]["key"]
    s3.objects[key] = {"body": data, "ctype": ctype,
                       "meta": meta_override or {"upload-id": str(t["id"]),
                                                 "user-id": t["fields"]["x-amz-meta-user-id"]}}
    return t, client.post_json(f"/api/v1/uploads/{t['id']}/complete")


def test_ticket_direct(s3, field, db):
    user = _user(db)
    task = db.scalar(select(Task).where(Task.assignee_id == user.id))
    r = _ticket(field, task_id=task.id)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["mode"] == "direct"
    assert body["fields"]["Content-Type"] == "image/png"
    assert body["fields"]["x-amz-meta-upload-id"] == str(body["id"])
    row = db.get(Upload, body["id"])
    assert row.status == "pending" and row.task_id == task.id and row.expires_at


def test_ticket_unknown_type_size_and_binding(s3, field):
    assert _ticket(field, ctype="text/plain").status_code == 400
    assert _ticket(field, size=0).status_code == 400
    assert _ticket(field, size=settings.max_upload_mb * 1024 * 1024 + 1).status_code == 413
    assert _ticket(field, purpose="issue_photo").status_code == 400
    assert _ticket(field, purpose="nonsense").status_code == 400


def test_ticket_scope(s3, field, db):
    user = _user(db)
    other_task = db.scalar(select(Task).where(Task.assignee_id != user.id))
    assert _ticket(field, task_id=other_task.id).status_code == 404
    own = {b.id for b in user.booths}
    other_booth = db.scalar(select(Booth.id).where(Booth.id.not_in(own)))
    assert other_booth and _ticket(field, purpose="issue_photo", booth_id=other_booth).status_code == 403


def test_ticket_field_only(field, leader):
    assert _ticket(leader, size=len(PNG)).status_code == 403


def test_ticket_quota(s3, field, db, monkeypatch):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    monkeypatch.setattr(settings, "upload_daily_count", 0)
    assert _ticket(field, task_id=task.id).status_code == 429


def test_complete_and_attach_task(s3, field, db):
    user = _user(db)
    task = db.scalar(select(Task).where(Task.assignee_id == user.id))
    t, done = _send(field, s3, task_id=task.id)
    assert done.status_code == 200, done.text
    name = done.json()["name"]
    assert uploads.key(name, "media") in s3.objects

    r = field.post_form(f"/api/v1/m/tasks/{task.id}/update", data={"note": "photo", "upload_id": t["id"]})
    assert r.status_code == 204, r.text
    event = db.scalar(select(TaskEvent).where(TaskEvent.attachment == name))
    assert event and event.task_id == task.id
    row = db.get(Upload, t["id"])
    assert row.status == "attached" and row.task_event_id == event.id


def test_complete_is_idempotent(s3, field, db):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    t, first = _send(field, s3, task_id=task.id)
    second = field.post_json(f"/api/v1/uploads/{t['id']}/complete")
    assert first.status_code == second.status_code == 200
    assert first.json()["name"] == second.json()["name"]


def test_complete_rejections(s3, field, db):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    # nothing at S3 yet
    t = _ticket(field, task_id=task.id).json()
    assert field.post_json(f"/api/v1/uploads/{t['id']}/complete").status_code == 409
    # size
    r = _ticket(field, task_id=task.id, size=len(PNG) + 100)
    body = r.json()
    s3.objects[body["fields"]["key"]] = {"body": PNG, "ctype": "image/png",
                                         "meta": {"upload-id": str(body["id"]),
                                                  "user-id": body["fields"]["x-amz-meta-user-id"]}}
    assert field.post_json(f"/api/v1/uploads/{body['id']}/complete").status_code == 400
    # magic bytes
    t, done = _send(field, s3, task_id=task.id, data=b"not a png" + b"\x00" * 24)
    assert done.status_code == 400
    # metadata
    t, done = _send(field, s3, task_id=task.id, meta_override={"upload-id": "1", "user-id": "1"})
    assert done.status_code == 403


def test_attach_guards(s3, field, field2, db):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    t, done = _send(field, s3, task_id=task.id)
    assert done.status_code == 200
    url = f"/api/v1/m/tasks/{task.id}/update"
    assert field.post_form(url, data={"note": "x", "upload_id": t["id"]}).status_code == 204
    assert field.post_form(url, data={"note": "x", "upload_id": t["id"]}).status_code == 409
    assert field.post_form(url, data={"note": "x", "upload_id": t["id"]},
                           files={"photo": ("p.png", PNG, "image/png")}).status_code == 400

    t2, done = _send(field, s3, task_id=task.id)
    assert field2.post_form(url, data={"note": "x", "upload_id": t2["id"]}).status_code == 404


def test_report_with_upload_ids(s3, field, db):
    user = _user(db)
    booth = user.booths[0]
    photo, photo_done = _send(field, s3, purpose="issue_photo", booth_id=booth.id)
    assert photo_done.status_code == 200
    voice, voice_done = _send(field, s3, purpose="issue_voice", booth_id=booth.id, data=WEBM, ctype="audio/webm")
    assert voice_done.status_code == 200

    r = field.post_form("/api/v1/m/issues", data={
        "booth_id": booth.id, "kind": "problem", "text": "Broken pump",
        "photo_upload_id": photo["id"], "voice_upload_id": voice["id"]})
    assert r.status_code == 200, r.text
    issue = db.get(Issue, r.json()["id"])
    assert issue.attachment == photo_done.json()["name"]
    assert issue.voice == voice_done.json()["name"]
    assert db.get(Upload, voice["id"]).issue_id == issue.id
    assert db.get(Upload, photo["id"]).issue_id == issue.id


def test_report_conflict_and_pending_attach(s3, field, db):
    booth = _user(db).booths[0]
    t = _ticket(field, purpose="issue_photo", booth_id=booth.id).json()
    r = field.post_form("/api/v1/m/issues", data={"booth_id": booth.id, "text": "x", "photo_upload_id": t["id"]})
    assert r.status_code == 409  # not completed yet
    r = field.post_form("/api/v1/m/issues", data={"booth_id": booth.id, "text": "x", "photo_upload_id": t["id"]},
                        files={"photo": ("p.png", PNG, "image/png")})
    assert r.status_code == 400


def test_media_requires_attachment(s3, field, db):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    t, done = _send(field, s3, task_id=task.id)
    name = done.json()["name"]
    assert field.get(f"/media/{name}").status_code == 404  # confirmed, but nothing points at it
    assert field.post_form(f"/api/v1/m/tasks/{task.id}/update",
                           data={"note": "x", "upload_id": t["id"]}).status_code == 204
    r = field.get(f"/media/{name}", follow_redirects=False)
    assert r.status_code == 307 and name in r.headers["location"]


def test_server_mode(field, db, monkeypatch):
    monkeypatch.setattr(settings, "upload_mode", "server")
    monkeypatch.setattr(settings, "s3_bucket", "")
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    r = _ticket(field, task_id=task.id)
    assert r.status_code == 200, r.text
    t = r.json()
    assert t["mode"] == "server" and t["upload_url"] == f"/uploads/{t['id']}/file"
    r = field.post_form(f"/api/v1{t['upload_url']}", files={"file": ("p.png", PNG, "image/png")})
    assert r.status_code == 200, r.text
    name = r.json()["name"]
    assert (settings.media_dir / name).is_file()
    assert field.post_json(f"/api/v1/uploads/{t['id']}/complete").json()["name"] == name
    r = field.post_form(f"/api/v1/m/tasks/{task.id}/update", data={"note": "x", "upload_id": t["id"]})
    assert r.status_code == 204, r.text


def test_cancel(s3, field, db):
    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    t = _ticket(field, task_id=task.id).json()
    headers = {"X-CSRF-Token": field.csrf}
    assert field.delete(f"/api/v1/uploads/{t['id']}", headers=headers).status_code == 204
    assert field.delete(f"/api/v1/uploads/{t['id']}", headers=headers).status_code == 204
    assert field.post_json(f"/api/v1/uploads/{t['id']}/complete").status_code == 410


def test_expired_upload_cannot_attach(s3, field, db):
    from app.timeutil import timedelta, utcnow

    task = db.scalar(select(Task).where(Task.assignee_id == _user(db).id))
    t, done = _send(field, s3, task_id=task.id)
    assert done.status_code == 200
    row = db.get(Upload, t["id"])
    row.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()
    r = field.post_form(f"/api/v1/m/tasks/{task.id}/update", data={"note": "x", "upload_id": t["id"]})
    assert r.status_code == 410

"""Management commands for schema setup, admin creation, demo data and upload cleanup."""
import argparse
import getpass
import random
import sys
import time
from datetime import date

from alembic import command
from alembic.config import Config
from botocore.exceptions import ClientError
from sqlalchemy import delete, func, select, update

from .constants import (AUDIT_ISSUE, AUDIT_TASK, OBJECT_AREA_MEDIA, OBJECT_AREA_PENDING, TASK_EVENT_COMPLETED,
                        TASK_EVENT_CREATED, UPLOAD_CONFIRMING, UPLOAD_EXPIRED, UPLOAD_OBJECT_TTL_DAYS, UPLOAD_PENDING)
from .config import BASE_DIR, settings
from .db import SessionLocal
from .models import (Assignment, AuditLog, Booth, Constituency, DailyUpdate, Issue, IssueKind, IssueStatus,
                     Organisation, Priority, Role, Task, TaskEvent, TaskStatus, Upload, User)
from .services.auth import normalise_phone, normalise_email
from .security import hash_password
from .services import messaging, summaries
from .services import org as org_service
from .timeutil import local_today, timedelta, utcnow


def init_db() -> None:
    cfg = Config(str(BASE_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BASE_DIR / "alembic"))
    command.upgrade(cfg, "head")
    print("Database is up to date.")


def create_admin(name: str | None, phone: str | None, email: str | None = None) -> None:
    name = name or input("Name: ").strip()
    phone = normalise_phone(phone or input("Phone: "))
    email = normalise_email(email) if email else None
    password = getpass.getpass("Password (8+ characters): ")
    if len(password) < 8:
        sys.exit("Password too short.")
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.phone == phone)):
            sys.exit(f"A user with phone {phone} already exists.")
        if email and db.scalar(select(User).where(User.email == email)):
            sys.exit(f"A user with email {email} already exists.")
        org = org_service.get_org(db)
        if org.is_tenant:
            sys.exit("CLI admins cannot be added to a tenant organisation.")
        db.add(User(name=name, phone=phone, email=email, role=Role.admin, password_hash=hash_password(password),
                    organisation=org))
        db.commit()
    if email:
        print(f"Super admin {name} created. Sign in at /admin/login with email {email}.")
    else:
        print(f"Super admin {name} created. Sign in at /login with phone {phone}. "
              "Pass --email next time so the admin can use the email door.")


VILLAGES = ["Rampura", "Kotli Kalan", "Dhanaula", "Bhagwanpura", "Sekha", "Mehta", "Jhandiala", "Gharuan",
            "Sirhind", "Bassi Pathana", "Nurpur Bet", "Manakwal", "Sahnewal", "Doraha", "Payal", "Katani Kalan",
            "Raikot", "Jagraon", "Sudhar", "Hathur", "Mullanpur", "Machhiwara", "Samrala", "Khanna"]
NAMES = ["Harpreet Singh", "Gurpreet Kaur", "Manpreet Singh", "Jaswinder Kaur", "Balwinder Singh",
         "Sukhwinder Kaur", "Rajwinder Singh", "Amarjit Kaur", "Kuldeep Singh", "Navjot Kaur", "Paramjit Singh",
         "Ranjit Kaur"]
COVER = [[14, 15], [14, 32], [11, 12, 13], [18], [21, 22], [27], [16, 17], [24], [31, 33], [19], [26, 28], [34]]
TASKS = ["Verify household list", "Collect ward-level update", "Distribute slips", "Booth committee headcount",
         "Verify shifted voters", "Meeting note — village elders", "Photo proof — road repair",
         "Check new voter registrations"]
ISSUES = [
    ("Water supply cut in the eastern lane for four days. Around 40 households affected.", Priority.high),
    ("Voter list still shows 11 names of people who moved away last year.", Priority.urgent),
    ("Cannot reach assigned households before evening — most families work outside the village.", Priority.normal),
    ("Street light near the polling station not working.", Priority.normal),
    ("Local dispute over the meeting venue.", Priority.high),
]


def seed_demo() -> None:
    rnd = random.Random(7)
    now = utcnow()
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(Booth)):
            sys.exit("Database already has booths; seed-demo only runs on an empty database.")
        pw = hash_password("demo1234")  # one hash reused for every demo account
        org = Organisation(name="Campaign team")
        const = Constituency(organisation=org, name="Ludhiana")
        db.add_all([org, const, Constituency(organisation=org, name="Jagraon")])
        booths = {}
        for i, v in enumerate(VILLAGES):
            b = Booth(constituency=const, number=11 + i, village=v, electors=620 + rnd.randint(0, 900),
                      polling_location=f"Govt School, {v}")
            booths[b.number] = b
            db.add(b)
        admin = User(name="Ravi Sharma", email="admin@boothops.demo", phone="9000000001", role=Role.admin,
                     password_hash=pw, organisation=org)
        leader = User(name="Simran Gill", phone="9000000002", role=Role.leader, password_hash=pw,
                      organisation=org, constituencies=[const])
        db.add_all([admin, leader])
        people = []
        for i, name in enumerate(NAMES):
            u = User(name=name, phone=f"98000000{i:02d}", role=Role.field, password_hash=pw,
                     organisation=org, last_seen_at=now - timedelta(hours=rnd.randint(0, 72)))
            for j, n in enumerate(COVER[i]):
                u.assignments.append(Assignment(booth=booths[n], is_contact=(j == 0 and i < 6)))
            people.append(u)
            db.add(u)
        db.flush()

        for k in range(40):
            p = people[k % len(people)]
            b = p.booths[k % len(p.booths)]
            created = now - timedelta(days=rnd.randint(0, 10), hours=rnd.randint(0, 12))
            st = rnd.choice([TaskStatus.done, TaskStatus.done, TaskStatus.pending, TaskStatus.progress])
            due = created + timedelta(days=rnd.choice([1, 2, 3]))
            t = Task(booth=b, assignee=p, created_by=leader, title=TASKS[k % len(TASKS)], status=st,
                     priority=rnd.choice(list(Priority)), due_at=due, created_at=created,
                     completed_at=created + timedelta(hours=rnd.randint(2, 30)) if st == TaskStatus.done else None,
                     instructions="Visit the assigned households, confirm the names against the printed list, "
                                  "and submit a photo of the completed sheet.")
            t.events.append(TaskEvent(author=leader, kind=TASK_EVENT_CREATED, created_at=created,
                                      note=f"Assigned to {p.name}"))
            if st == TaskStatus.done:
                t.events.append(TaskEvent(author=p, kind=TASK_EVENT_COMPLETED, created_at=t.completed_at))
            db.add(t)
            db.add(AuditLog(actor=leader, booth=b, kind=AUDIT_TASK, created_at=created,
                            action=f"Task “{t.title}” created for {p.name}"))

        for k, (text, pri) in enumerate(ISSUES):
            p = people[k]
            created = now - timedelta(hours=3 + 20 * k)
            iss = Issue(booth=p.booths[0], reported_by=p, text=text, priority=pri, created_at=created,
                        kind=IssueKind.problem, status=[IssueStatus.open, IssueStatus.open, IssueStatus.ack,
                                                        IssueStatus.resolved, IssueStatus.resolved][k])
            if iss.status == IssueStatus.resolved:
                iss.resolved_at, iss.resolved_by, iss.resolution_note = created + timedelta(hours=5), leader, \
                    "Followed up with the panchayat; fixed."
            db.add(iss)
            db.add(AuditLog(actor=p, booth=iss.booth, kind=AUDIT_ISSUE, created_at=created, action="Issue reported"))

        seeded_update_days: set[tuple[int, date]] = set()
        for p in people[:9]:
            for d in range(rnd.randint(0, 6)):
                day = local_today() - timedelta(days=d)
                for b in p.booths:
                    key = (b.id, day)
                    if key in seeded_update_days:
                        continue
                    seeded_update_days.add(key)
                    db.add(DailyUpdate(booth=b, user=p, date=day, update_day=day,
                                       households_visited=rnd.randint(4, 20),
                                       summary="Visited households, updated the list.",
                                       created_at=now - timedelta(days=d, hours=2)))
        db.flush()
        t = messaging.booth_thread(db, booths[14])
        messaging.post(db, t, people[0], "Booth 14 done for today. Water problem is still there in the eastern lane.")
        messaging.post(db, t, leader, "Noted. Please raise it as an issue with a photo so it goes into the tracker.")
        messaging.send_direct(db, leader, people[0], "Please add a photo with the next update.")
        db.commit()
    print("Demo data created. Every demo account uses password: demo1234")
    print("  Super admin  admin@boothops.demo  9000000001  (Ravi Sharma — email door, phone fallback)")
    print("  Leader       9000000002  (Simran Gill — staff door)")
    print("  Field        9800000000  (Harpreet Singh — Booths 14 & 15 — staff door)")


def check_s3() -> None:
    """Prove the bucket credentials and permissions with a tiny round trip."""
    from .services import uploads

    if not settings.s3_enabled:
        print("S3 is not configured: set S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.")
        return
    client, name = uploads.s3_client(), uploads.new_name(".png")
    probe = uploads.key(name, OBJECT_AREA_PENDING)
    try:
        client.head_bucket(Bucket=settings.s3_bucket)
        print(f"bucket       {settings.s3_bucket} ({settings.s3_region}) ok")
        client.put_object(Bucket=settings.s3_bucket, Key=probe, Body=b"\x89PNG\r\n\x1a\nprobe",
                          ContentType="image/png")
        print("put          ok")
        size = client.head_object(Bucket=settings.s3_bucket, Key=probe)["ContentLength"]
        print(f"head         ok ({size} bytes)")
        client.delete_object(Bucket=settings.s3_bucket, Key=probe)
        print("delete       ok")
    except ClientError as err:
        raise SystemExit(f"S3 check failed: {err.response.get('Error', {}).get('Code', err)}")


def cleanup_uploads() -> None:
    """Reset abandoned tickets, expire stale ones and delete unreferenced media."""
    from .services import uploads

    db = SessionLocal()
    try:
        stale = db.execute(update(Upload).where(
            Upload.status == UPLOAD_CONFIRMING, Upload.created_at < utcnow() - timedelta(minutes=15)
        ).values(status=UPLOAD_PENDING))
        expired = db.execute(update(Upload).where(
            Upload.status.in_((UPLOAD_PENDING, UPLOAD_CONFIRMING)), Upload.expires_at < utcnow()
        ).values(status=UPLOAD_EXPIRED))
        db.commit()
        print(f"tickets       {stale.rowcount} back to pending, {expired.rowcount} expired")

        # ponytail: every referenced name in memory; fine for campaign-scale media, switch to
        # a per-candidate query if this ever grows past a few hundred thousand rows.
        referenced = set()
        for column in (TaskEvent.attachment, Issue.attachment, Issue.voice):
            referenced |= set(db.scalars(select(column).where(column.is_not(None))))
        cutoff = time.time() - UPLOAD_OBJECT_TTL_DAYS * 86400
        removed = 0
        if settings.s3_enabled:
            paginator = uploads.s3_client().get_paginator("list_objects_v2")
            prefix = settings.s3_prefix + f"{OBJECT_AREA_MEDIA}/"
            for page in paginator.paginate(Bucket=settings.s3_bucket, Prefix=prefix):
                for obj in page.get("Contents", []):
                    name = obj["Key"].rsplit("/", 1)[-1]
                    if obj["LastModified"].timestamp() < cutoff and name not in referenced \
                            and uploads.NAME_RE.match(name):
                        uploads.s3_client().delete_object(Bucket=settings.s3_bucket, Key=obj["Key"])
                        removed += 1
        if settings.media_dir.is_dir():
            for path in settings.media_dir.iterdir():
                if path.is_file() and path.stat().st_mtime < cutoff and path.name not in referenced:
                    path.unlink()
                    removed += 1
        old = db.execute(delete(Upload).where(
            Upload.status == UPLOAD_EXPIRED, Upload.expires_at < utcnow() - timedelta(days=30)))
        db.commit()
        print(f"files         {removed} unreferenced removed")
        print(f"rows          {old.rowcount} expired rows deleted")
    finally:
        db.close()


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init-db")
    ca = sub.add_parser("create-admin")
    ca.add_argument("--name")
    ca.add_argument("--phone")
    ca.add_argument("--email", help="Admin sign-in address. Phone stays available as the legacy fallback.")
    sub.add_parser("seed-demo")
    sub.add_parser("check-s3")
    sub.add_parser("cleanup-uploads")
    gs = sub.add_parser("generate-summaries")
    gs.add_argument("--date", type=date.fromisoformat, help="YYYY-MM-DD; defaults to yesterday")
    gs.add_argument("--thread", type=int, help="Only summarize one conversation")
    gs.add_argument("--dry-run", action="store_true", help="Print the result without saving it")
    args = parser.parse_args(argv)
    if args.cmd == "init-db":
        init_db()
    elif args.cmd == "create-admin":
        create_admin(args.name, args.phone, args.email)
    elif args.cmd == "seed-demo":
        seed_demo()
    elif args.cmd == "check-s3":
        check_s3()
    elif args.cmd == "cleanup-uploads":
        cleanup_uploads()
    elif args.cmd == "generate-summaries":
        with SessionLocal() as db:
            summaries.generate_cli(db, args.date, args.thread, args.dry_run)


if __name__ == "__main__":
    main()

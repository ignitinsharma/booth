"""Measure connection and minimal-query latency using the configured PostgreSQL URL."""
from __future__ import annotations

import socket
import statistics
import sys
from pathlib import Path
from time import perf_counter

from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.db import engine  # noqa: E402


def milliseconds(started: float) -> float:
    return (perf_counter() - started) * 1000


def report(label: str, values: list[float]) -> None:
    ordered = sorted(values)
    p95 = ordered[(95 * len(ordered) + 99) // 100 - 1]
    print(f"{label:<37} {min(values):>9.2f} {statistics.median(values):>9.2f} {p95:>9.2f}")


def main() -> None:
    if engine.dialect.name != "postgresql":
        raise RuntimeError("This probe requires the app's PostgreSQL DATABASE_URL")

    host = engine.url.host or "<unset>"
    print(f"DATABASE_URL host: {host}")
    try:
        addresses = sorted({item[4][0] for item in socket.getaddrinfo(host, engine.url.port or 5432)})
        print(f"Resolved addresses: {', '.join(addresses)}")
    except OSError as exc:
        print(f"DNS lookup failed: {type(exc).__name__}")

    # NullPool guarantees a new physical connection and TLS handshake on each run.
    fresh_engine = create_engine(engine.url, poolclass=NullPool)
    try:
        fresh = []
        for _ in range(5):
            started = perf_counter()
            with fresh_engine.connect():
                fresh.append(milliseconds(started))

        with engine.connect() as conn:
            version = conn.scalar(text("SHOW server_version"))
            server_addr = conn.scalar(text("SELECT inet_server_addr()"))
            print(f"PostgreSQL server_version: {version}")
            print(f"Connected server address: {server_addr} (may be a pooler-local address)")
            conn.scalar(text("SELECT 1"))
            open_connection = []
            for _ in range(20):
                started = perf_counter()
                conn.scalar(text("SELECT 1"))
                open_connection.append(milliseconds(started))

        pooled = {}
        for pre_ping in (True, False):
            pool_engine = create_engine(engine.url, pool_size=1, max_overflow=0, pool_pre_ping=pre_ping)
            try:
                with pool_engine.connect() as conn:
                    conn.scalar(text("SELECT 1"))  # populate pool before measuring checkouts
                checkout_samples, query_samples, total_samples = [], [], []
                for _ in range(20):
                    started = perf_counter()
                    with pool_engine.connect() as conn:
                        checked_out = perf_counter()
                        conn.scalar(text("SELECT 1"))
                        completed = perf_counter()
                        checkout_samples.append((checked_out - started) * 1000)
                        query_samples.append((completed - checked_out) * 1000)
                        total_samples.append((completed - started) * 1000)
                pooled[pre_ping] = (checkout_samples, query_samples, total_samples)
            finally:
                pool_engine.dispose()

        print("\nMeasurement (ms)                       min    median       p95")
        report("New connection, including TLS (n=5)", fresh)
        report("SELECT 1, already open (n=20)", open_connection)
        for pre_ping in (True, False):
            name = "ping" if pre_ping else "no ping"
            checkout, query, total = pooled[pre_ping]
            report(f"Pooled checkout, {name} (n=20)", checkout)
            report(f"Pooled SELECT 1, {name} (n=20)", query)
            report(f"Pooled checkout + SELECT 1, {name} (n=20)", total)
    finally:
        fresh_engine.dispose()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Driver exceptions can embed connection URLs or SQL parameters.
        print(f"Probe failed: {type(exc).__name__}. Check database reachability and credentials.", file=sys.stderr)
        raise SystemExit(1) from None

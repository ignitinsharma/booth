from app.db import make_engine


def test_postgres_pool_recycles_without_checkout_ping():
    engine = make_engine("postgresql+psycopg://user:password@localhost/test")
    try:
        assert engine.pool._recycle == 300
        assert engine.pool._pre_ping is False
    finally:
        engine.dispose()

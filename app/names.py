"""Account-name key shared by writes, lookups and the schema backfill."""


def normalize_name(name: str) -> str:
    return " ".join(name.split()).lower()

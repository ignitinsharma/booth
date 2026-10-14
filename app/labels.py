"""Display labels and colour keys shared by templates and CSV exports."""

HEALTH = {"good": ("grn", "Good"), "attention": ("amb", "Attention"), "critical": ("red", "Critical")}
PRIORITY = {"normal": ("gry", "Normal"), "high": ("amb", "High"), "urgent": ("red", "Urgent")}
ANNOUNCE_PRIORITY = {"normal": ("gry", "Normal"), "high": ("amb", "Important"), "urgent": ("red", "Urgent")}
TASK_STATUS = {"pending": ("amb", "Pending"), "progress": ("blu", "In progress"),
               "done": ("grn", "Completed"), "overdue": ("red", "Overdue")}
ISSUE_STATUS = {"open": ("red", "Open"), "ack": ("amb", "Acknowledged"),
                "resolved": ("grn", "Resolved"), "dismissed": ("gry", "Dismissed")}
ISSUE_KIND = {"problem": "Problem", "task_problem": "Task problem", "information": "Information",
              "urgent": "Urgent", "other": "Other"}
ROLE = {"admin": "Super admin", "leader": "Leader", "field": "Field"}
FEED_ICON = {"task": ("✓", "grn"), "issue": ("⚑", "red"), "message": ("✉", "gry"), "update": ("✎", "pur"),
             "assign": ("☖", "blu"), "admin": ("⚙", "gry"), "info": ("•", "gry")}


def booth_label(numbers: list[int]) -> str:
    numbers = sorted(numbers)
    if not numbers:
        return "No booths"
    if len(numbers) == 1:
        return f"Booth {numbers[0]}"
    return "Booths " + ", ".join(map(str, numbers[:-1])) + f" & {numbers[-1]}"


def plural(n: int, word: str, many: str | None = None) -> str:
    return f"{n} {word if n == 1 else (many or word + 's')}"

"""Display labels shared by the JSON API and the CSV exports."""

HEALTH = {"good": ("grn", "Good"), "attention": ("amb", "Attention"), "critical": ("red", "Critical")}
ISSUE_KIND = {"problem": "Problem", "task_problem": "Task problem", "information": "Information",
              "urgent": "Urgent", "other": "Other"}
ROLE = {"admin": "Super admin", "leader": "Leader", "field": "Field"}


def booth_label(numbers: list[int]) -> str:
    numbers = sorted(numbers)
    if not numbers:
        return "No booths"
    if len(numbers) == 1:
        return f"Booth {numbers[0]}"
    return "Booths " + ", ".join(map(str, numbers[:-1])) + f" & {numbers[-1]}"

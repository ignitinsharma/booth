const dateParts = new Map<string, Intl.DateTimeFormat>();
const clockParts = new Map<string, Intl.DateTimeFormat>();

function calendar(timezone: string) {
  let formatter = dateParts.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" });
    dateParts.set(timezone, formatter);
  }
  return formatter;
}

export function messageDateKey(isoUtc: string, timezone: string) {
  const parts = calendar(timezone).formatToParts(new Date(isoUtc));
  const value = (part: string) => parts.find((item) => item.type === part)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function messageDateLabel(isoUtc: string, timezone: string) {
  const key = messageDateKey(isoUtc, timezone);
  const today = messageDateKey(new Date().toISOString(), timezone);
  const [year, month, day] = today.split("-").map(Number);
  const yesterday = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", { timeZone: timezone, day: "numeric", month: "short", year: "numeric" }).format(new Date(isoUtc));
}

export function messageTime(isoUtc: string, timezone: string) {
  let formatter = clockParts.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-IN", { timeZone: timezone, hour: "numeric", minute: "2-digit", hour12: true });
    clockParts.set(timezone, formatter);
  }
  return formatter.format(new Date(isoUtc));
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase() ?? "").join("");
}

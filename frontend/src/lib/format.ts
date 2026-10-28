/** "1 open issue", "3 open issues", plural(2, "person", "people") */
export function plural(n: number, word: string, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}

/** "Yesterday, 26 Oct" for an explicit day; "Mon, 26 Oct" for a fallback day. */
export function formatSummaryDate(iso: string, latest = false): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(year, month - 1, day);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const monthName = date.toLocaleDateString("en-GB", { month: "short" });
  if (latest) return `${weekday}, ${day} ${monthName}`;
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const label = date.toDateString() === yesterday.toDateString() ? "Yesterday" : weekday;
  return `${label}, ${day} ${monthName}`;
}

import { api } from "@/lib/api";
import type { Report, ReportBoothPage, ReportOverview, ReportPersonPage, ReportRange } from "./types";

export const reportsApi = {
  get: (range: ReportRange) => api.get<Report>(`/reports?range=${range}`),
  overview: (range: ReportRange, signal?: AbortSignal) =>
    api.get<ReportOverview>(`/reports/overview?range=${range}`, { signal }),
  boothPage: (range: ReportRange, after: string | null, signal?: AbortSignal) =>
    api.get<ReportBoothPage>(`/reports/booths/page?range=${range}&limit=30${after ? `&after=${encodeURIComponent(after)}` : ""}`, { signal }),
  personPage: (range: ReportRange, after: string | null, signal?: AbortSignal) =>
    api.get<ReportPersonPage>(`/reports/people/page?range=${range}${after ? `&after=${encodeURIComponent(after)}` : ""}`, { signal }),
  // plain links: the browser downloads the file with the session cookie
  csvUrl: (kind: "booths" | "people", range: ReportRange) => `/api/v1/reports/${kind}.csv?range=${range}`,
};

/** Download a scoped CSV with the filename supplied by the API. */
export async function downloadCsv(url: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail : "Download failed");
  }
  const filename = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1];
  if (!filename) throw new Error("Download filename missing");
  const blobUrl = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

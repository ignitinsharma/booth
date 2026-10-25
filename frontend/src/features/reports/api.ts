import { api } from "@/lib/api";
import type { Report, ReportBoothPage, ReportOverview, ReportPersonPage, ReportRange } from "./types";

export const reportsApi = {
  get: (range: ReportRange) => api.get<Report>(`/reports?range=${range}`),
  overview: (range: ReportRange, signal?: AbortSignal) =>
    api.get<ReportOverview>(`/reports/overview?range=${range}`, { signal }),
  boothPage: (range: ReportRange, after: string | null, signal?: AbortSignal) =>
    api.get<ReportBoothPage>(`/reports/booths/page?range=${range}${after ? `&after=${encodeURIComponent(after)}` : ""}`, { signal }),
  personPage: (range: ReportRange, after: string | null, signal?: AbortSignal) =>
    api.get<ReportPersonPage>(`/reports/people/page?range=${range}${after ? `&after=${encodeURIComponent(after)}` : ""}`, { signal }),
  // plain links: the browser downloads the file with the session cookie
  csvUrl: (kind: "booths" | "people", range: ReportRange) => `/api/v1/reports/${kind}.csv?range=${range}`,
};

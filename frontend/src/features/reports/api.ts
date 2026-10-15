import { api } from "@/lib/api";
import type { Report, ReportRange } from "./types";

export const reportsApi = {
  get: (range: ReportRange) => api.get<Report>(`/reports?range=${range}`),
  // plain links: the browser downloads the file with the session cookie
  csvUrl: (kind: "booths" | "people", range: ReportRange) => `/api/v1/reports/${kind}.csv?range=${range}`,
};

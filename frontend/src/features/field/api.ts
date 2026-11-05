import type { TaskDetail } from "@/features/tasks/types";
import { api } from "@/lib/api";
import type { DailyInput, FieldAnnouncement, FieldBooths, FieldDaily, FieldHome, FieldMe, FieldTaskBoard, ReportInput, ReportOptions } from "./types";

export const fieldApi = {
  /** Passing a booth makes it the current booth (kept in the session, shared with the old /m app). */
  home: (booth?: number) => api.get<FieldHome>(`/m/home${booth ? `?booth=${booth}` : ""}`),
  /** Every task of mine, grouped under each booth I cover (the tasks page). */
  taskBoard: () => api.get<FieldTaskBoard>("/m/task-board"),
  task: (id: number) => api.get<TaskDetail>(`/m/tasks/${id}`),
  reportOptions: (task: number | null) => api.get<ReportOptions>(`/m/report-options${task ? `?task=${task}` : ""}`),
  booths: () => api.get<FieldBooths>("/m/booths"),
  /** Passing a booth shows that booth's update; it also becomes the current one (kept in the session). */
  daily: (booth?: number) => api.get<FieldDaily>(`/m/daily${booth ? `?booth=${booth}` : ""}`),
  me: () => api.get<FieldMe>("/m/me"),
  badges: () => api.get<{ unread: number; announcements: number; issues: number }>("/m/badges"),
  announcements: (status: "new" | "read", before?: number) =>
    api.get<FieldAnnouncement[]>(`/m/announcements?status=${status}${before ? `&before=${before}` : ""}`),
};

/**
 * Field actions that also work without signal: each is sent through the offline queue (offline/queue.ts sendOrQueue),
 * which posts it now or keeps it on the phone. `label` is what the Me page shows while it waits.
 */
export const fieldActions = {
  ack: (id: number, isNew = true) => ({
    label: isNew ? "New announcement read" : "Announcement acknowledged",
    path: `/announcements/${id}/read`,
  }),
  startTask: (id: number) => ({ label: `Started task #${id}`, path: `/m/tasks/${id}/start` }),
  taskUpdate: (id: number, note: string, photo: File | null, uploadId?: number) => {
    const form = new FormData();
    form.set("note", note);
    if (uploadId) form.set("upload_id", String(uploadId));
    else if (photo) form.set("photo", photo);
    return { label: `Update on task #${id}`, path: `/m/tasks/${id}/update`, form };
  },
  completeTask: (id: number) => ({ label: `Completed task #${id}`, path: `/m/tasks/${id}/complete`, json: { note: "" } }),
  holdTask: (id: number, note: string) => ({ label: `Task #${id} put on hold`, path: `/m/tasks/${id}/hold`, json: { note } }),
  resumeTask: (id: number) => ({ label: `Task #${id} resumed`, path: `/m/tasks/${id}/resume`, json: {} }),
  report: (r: ReportInput, booth: string, uploaded?: { photo?: number; voice?: number }) => {
    const form = new FormData();
    form.set("booth_id", String(r.booth_id));
    form.set("kind", r.kind);
    form.set("text", r.text);
    form.set("priority", r.priority);
    if (r.task_id) form.set("task_id", String(r.task_id));
    if (r.latitude !== null && r.longitude !== null) {
      form.set("latitude", String(r.latitude));
      form.set("longitude", String(r.longitude));
    }
    if (uploaded?.photo) form.set("photo_upload_id", String(uploaded.photo));
    else if (r.photo) form.set("photo", r.photo);
    if (uploaded?.voice) form.set("voice_upload_id", String(uploaded.voice));
    else if (r.voice) form.set("voice", r.voice);
    return { label: `Issue report · ${booth}`, path: "/m/issues", form };
  },
  daily: (body: DailyInput, booth: string) => ({ label: `Daily update · ${booth}`, path: "/m/daily", json: body }),
  reply: (threadId: number, body: string) => ({ label: "Message", path: `/messages/threads/${threadId}`, json: { body } }),
};

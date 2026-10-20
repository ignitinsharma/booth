/**
 * Photo/voice uploads for the field app (AWS.md §9.1): ticket → direct-to-S3 (or server) → complete.
 * The S3 POST must NOT go through lib/api.ts: that wrapper adds /api/v1, CSRF and cookies, none of which belong there.
 */
import { api, ApiError } from "@/lib/api";
import { NeedsSignalError } from "./offline/queue";

export type UploadPurpose = "task_photo" | "issue_photo" | "issue_voice";
export type UploadCtx = { task_id?: number; booth_id?: number };
export type Uploaded = { id: number; name: string; url: string };

type Ticket = {
  id: number;
  mode: "direct" | "server";
  url?: string;
  fields?: Record<string, string>;
  upload_url?: string;
};

export class UploadError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

// ponytail: pre-check against the server default; the server still enforces MAX_UPLOAD_MB and returns 413
const MAX_BYTES = 10 * 1024 * 1024;
const EXT = {
  image: ["jpg", "jpeg", "png", "webp", "heic"],
  audio: ["mp3", "m4a", "ogg", "wav", "webm", "aac"],
};
// browsers report "" for some files (notably HEIC on iOS)
const MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic",
  mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav", webm: "audio/webm", aac: "audio/aac",
};

function extension(file: File) {
  return file.name.split(".").pop()?.toLowerCase() ?? "";
}

function contentType(file: File) {
  return (file.type || MIME[extension(file)] || "").split(";")[0].trim().toLowerCase();
}

function checked(purpose: UploadPurpose, file: File) {
  const kind = purpose === "issue_voice" ? "audio" : "image";
  if (!EXT[kind].includes(extension(file))) {
    throw new UploadError(`That ${kind} file type is not allowed. Pick a ${EXT[kind].join(", ")} file.`);
  }
  if (!contentType(file).startsWith(`${kind}/`)) {
    throw new UploadError("That file does not look like the type it claims to be.");
  }
  if (file.size <= 0) throw new UploadError("That file is empty.");
  if (file.size > MAX_BYTES) throw new UploadError("That file is larger than 10 MB.");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ticket(purpose: UploadPurpose, file: File, ctx: UploadCtx) {
  return api.post<Ticket>("/uploads/ticket", {
    purpose,
    content_type: contentType(file),
    size: file.size,
    ...ctx,
  });
}

async function postToS3(t: Ticket, file: File) {
  const form = new FormData();
  for (const [k, v] of Object.entries(t.fields ?? {})) form.append(k, v);
  form.append("file", file); // must be last: S3 policies ignore what follows the file
  return fetch(t.url!, { method: "POST", body: form, credentials: "omit" });
}

async function complete(id: number): Promise<Uploaded> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await api.post<{ name: string; url: string }>(`/uploads/${id}/complete`, {});
      return { ...res, id };
    } catch (e) {
      // no signal, or the row is still "confirming": the call is idempotent, try once more
      if (attempt === 0 && (e instanceof TypeError || (e instanceof ApiError && e.status === 409))) {
        await sleep(700);
        continue;
      }
      throw e;
    }
  }
}

/** Upload one file and leave it confirmed but unattached; the caller then attaches the returned id. */
export async function uploadFile(purpose: UploadPurpose, file: File, ctx: UploadCtx): Promise<Uploaded> {
  if (!navigator.onLine) throw new NeedsSignalError();
  checked(purpose, file);

  let t = await ticket(purpose, file, ctx);
  if (t.mode === "direct") {
    let res = await postToS3(t, file);
    if (res.status === 403) {
      // signature expired (or the policy did): fetch a fresh ticket once, then surface the failure
      t = await ticket(purpose, file, ctx);
      res = await postToS3(t, file);
    }
    if (!res.ok) throw new UploadError("Could not reach storage. Try again.", res.status);
  } else {
    if (!t.upload_url) throw new UploadError("Storage is not configured.");
    const form = new FormData();
    form.append("file", file);
    await api.post(t.upload_url, form);
  }
  return complete(t.id);
}

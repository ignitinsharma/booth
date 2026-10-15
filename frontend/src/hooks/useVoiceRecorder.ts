"use client";
import { useEffect, useMemo, useRef, useState } from "react";

const MAX_SECONDS = 180;
// a microphone held by another app can leave the request hanging; give up and offer a file instead
const MIC_TIMEOUT_MS = 20_000;
// Chrome/Android record webm, Safari/iPhone mp4 (saved as .m4a); both are allowed by the server
const FORMATS = [
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/webm", ext: "webm" },
  { mime: "audio/mp4", ext: "m4a" },
];

type Status = "idle" | "starting" | "recording" | "done" | "unsupported" | "denied" | "failed";

/** Record a voice note with the browser's own recorder (MediaRecorder). Falls back to "choose a file" when it can't. */
export function useVoiceRecorder() {
  const [status, setStatus] = useState<Status>("idle");
  const [seconds, setSeconds] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const count = useRef(0);

  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  // leaving the page mid-recording releases the microphone
  useEffect(() => () => {
    stopTimer();
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  const stop = () => {
    stopTimer();
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    const format = typeof MediaRecorder === "undefined" ? undefined : FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime));
    if (!format || !navigator.mediaDevices?.getUserMedia) return setStatus("unsupported");
    let stream: MediaStream;
    setStatus("starting");
    try {
      let timedOut = false;
      const request = navigator.mediaDevices.getUserMedia({ audio: true });
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), MIC_TIMEOUT_MS));
      timeout.catch(() => (timedOut = true));
      // if the microphone turns up after we gave up, release it straight away
      request.then((s) => timedOut && s.getTracks().forEach((t) => t.stop()), () => {});
      stream = await Promise.race([request, timeout]);
    } catch (e) {
      // NotAllowedError = the person (or the browser) said no; anything else = no usable microphone
      return setStatus(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "failed");
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { mimeType: format.mime });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: format.mime.split(";")[0] });
      setFile(new File([blob], `voice-note.${format.ext}`, { type: blob.type }));
      setStatus("done");
    };
    recorder.current = rec;
    rec.start();
    setFile(null);
    count.current = 0;
    setSeconds(0);
    setStatus("recording");
    timer.current = setInterval(() => {
      count.current += 1;
      setSeconds(count.current);
      if (count.current >= MAX_SECONDS) stop();
    }, 1000);
  };

  return {
    status,
    isRecording: status === "recording",
    // no recorder or no microphone: offer a file picker instead
    isStarting: status === "starting",
    needsFile: status === "unsupported" || status === "denied" || status === "failed",
    message: {
      denied: "Microphone not allowed. You can choose a recording instead.",
      failed: "Couldn't start the microphone. You can choose a recording instead.",
      unsupported: "This phone can't record here. Choose a recording instead.",
    }[status as "denied" | "failed" | "unsupported"] ?? "",
    elapsed: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    file,
    url,
    start,
    stop,
    chooseFile: (f: File | null) => {
      setFile(f);
      if (f) setStatus("done");
    },
    clear: () => {
      setFile(null);
      setSeconds(0);
      setStatus((s) => (s === "done" ? "idle" : s));
    },
  };
}

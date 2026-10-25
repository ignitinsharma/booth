"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { authApi, meKey } from "@/features/auth/api";
import { useCopyText } from "@/hooks/useCopyText";
import { plural } from "@/lib/format";
import { adminApi } from "../api";
import type { ImportKind } from "../types";
import { importOptionsQuery } from "../import-options";

export const UPDATE_OPTIONS: { value: "no" | "yes"; label: string }[] = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes" },
];

/** The constituency list for both import cards. */
export function useImportPage() {
  const queryClient = useQueryClient();
  const [newConstituency, setNewConstituency] = useState("");
  const { data: me } = useQuery({ queryKey: meKey, queryFn: authApi.me, enabled: false });
  const isAdmin = me?.role === "admin";
  const { data, isPending, error, refetch } = useQuery({ ...importOptionsQuery(), enabled: isAdmin });
  const add = useMutation({
    mutationFn: () => adminApi.addConstituency(newConstituency.trim()),
    onSuccess: async () => {
      setNewConstituency("");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });
  return {
    isForbidden: !!me && !isAdmin,
    isLoading: !me || (isAdmin && isPending),
    error: error?.message ?? "",
    retry: () => refetch(),
    constituencies: data?.constituencies ?? [],
    canAddConstituency: data?.is_tenant === false,
    newConstituency,
    setNewConstituency: (value: string) => { add.reset(); setNewConstituency(value); },
    addConstituency: (event: React.FormEvent) => { event.preventDefault(); if (newConstituency.trim() && !add.isPending) add.mutate(); },
    isAddingConstituency: add.isPending,
    addConstituencyError: add.error?.message ?? "",
  };
}

/** One import card: constituency, file, options, upload and its result. */
export function useImport(kind: ImportKind, constituencies: { id: number; name: string }[]) {
  const queryClient = useQueryClient();
  const copy = useCopyText();
  const [constituencyId, setConstituencyId] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [update, setUpdate] = useState<"no" | "yes">("no");
  const chosen = constituencyId ?? constituencies[0]?.id ?? null;

  const run = useMutation({
    mutationFn: () => adminApi.importCsv(kind, chosen!, file!, update === "yes"),
    onSuccess: (r) => {
      if (r.errors.length) return;
      // new booths/people show up everywhere else too
      return Promise.all(["admin-users", "booths", "people", "dashboard", "reports"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
  });
  const r = run.data;
  const passwords = r?.credentials.length ? ["name,phone,password", ...r.credentials.map((c) => `${c.name},${c.phone},${c.password}`)].join("\n") : null;

  return {
    constituencyItems: constituencies.map((c) => ({ value: String(c.id), label: c.name })),
    constituency: chosen === null ? null : String(chosen),
    setConstituency: (v: string | null) => v && setConstituencyId(Number(v)),
    fileName: file?.name ?? "",
    fileError,
    setFile: (f: File | null) => {
      run.reset();
      const supported = !f || /\.(csv|xlsx)$/i.test(f.name);
      setFileError(supported ? "" : "Unsupported file type. Choose a .csv or .xlsx file.");
      setFile(supported ? f : null);
    },
    update,
    setUpdate,
    canRun: !!file && chosen !== null && !run.isPending,
    isRunning: run.isPending,
    runError: run.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      run.mutate();
    },
    result: r && {
      ok: r.errors.length === 0,
      title: `${r.file} · ${r.errors.length ? "nothing imported" : "import complete"}`,
      counts: [`${plural(r.read, "row")} read`, `${r.created} created`, `${r.updated} updated`, plural(r.errors.length, "problem")].join(" · "),
      errors: r.errors.slice(0, 200),
      moreErrors: Math.max(0, r.errors.length - 200),
      credentials: r.credentials,
    },
    copied: copy.isCopied(passwords),
    copyPasswords: () => copy.copy(passwords),
  };
}

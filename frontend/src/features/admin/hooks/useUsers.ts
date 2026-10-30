"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { ROLE_LABEL } from "@/features/auth/types";
import type { Role } from "@/features/auth/types";
import { useCopyText } from "@/hooks/useCopyText";
import { adminApi } from "../api";
import type { Account, AccountCreated } from "../types";

const ROLES: Role[] = ["admin", "leader", "field"];
type Filter = Role | "all";
type StatusFilter = "active" | "deactivated";
type Confirm = { kind: "reset" | "toggle"; account: Account };
type Shown = { name: string; password: string; phone?: string | null };

function matches(a: Account, q: string) {
  const ql = q.trim().toLowerCase();
  const digits = ql.replace(/\D/g, "");
  return !ql || a.name.toLowerCase().includes(ql) || (digits !== "" && (a.phone ?? "").includes(digits));
}

export function useUsers() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { me } = useMe();
  const isAdmin = me?.role === "admin";
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["admin-users"], queryFn: adminApi.users, enabled: isAdmin });
  const copy = useCopyText();

  // ?role= matches the old Jinja page, so /admin/users?role=leader links keep working
  const filter: Filter = ROLES.find((r) => r === params.get("role")) ?? "all";
  const status: StatusFilter = params.get("status") === "deactivated" ? "deactivated" : "active";
  const [query, setQuery] = useState(params.get("q") ?? "");
  const urlQuery = params.get("q") ?? "";
  const pendingQuery = useRef<string | null>(null);
  useEffect(() => {
    if (pendingQuery.current !== null) {
      if (pendingQuery.current === urlQuery) pendingQuery.current = null;
      return;
    }
    const timer = window.setTimeout(() => setQuery(urlQuery), 0);
    return () => window.clearTimeout(timer);
  }, [urlQuery]);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [editing, setEditing] = useState<{ account: Account; selected: number[] } | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [creating, setCreating] = useState(false);

  const sync = (next: { filter?: Filter; status?: StatusFilter; q?: string }) => {
    const sp = new URLSearchParams();
    const f = next.filter ?? filter;
    const s = next.status ?? status;
    const q = (next.q ?? query).trim();
    if (f !== "all") sp.set("role", f);
    if (s !== "active") sp.set("status", s);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  // the row stays busy until the list has refreshed; a password reset changes nothing in the list, so it skips that
  const action = useMutation({
    mutationFn: ({ run }: { id: number; run: () => Promise<unknown>; refresh?: false }) => run(),
    onSuccess: (_data, v) => v.refresh ?? refresh(),
  });

  const names = new Map((data?.constituencies ?? []).map((c) => [c.id, c.name]));
  const scope = (a: Account) => {
    if (a.role === "admin") return "Everything";
    if (a.role === "leader") return a.constituency_ids.map((id) => names.get(id)).filter(Boolean).join(", ") || "No constituencies";
    if (!a.booths.length) return "No booths";
    return `${a.booths.length === 1 ? "Booth" : "Booths"} ${a.booths.join(", ")}`;
  };

  const counts = data?.role_counts_by_status[status] ?? { admin: 0, leader: 0, field: 0 };
  const searched = (data?.users ?? []).filter((a) => matches(a, query));
  const shownUsers = searched.filter((a) => a.is_active === (status === "active") && (filter === "all" || a.role === filter));

  return {
    isForbidden: !!me && !isAdmin,
    isLoading: !me || (isAdmin && isPending),
    error: error?.message ?? "",
    retry: () => refetch(),

    counts,
    status,
    statusLabel: status === "active" ? "Active" : "Deactivated",
    statusFilters: (["active", "deactivated"] as const).map((s) => ({ value: s, label: s === "active" ? "Active" : "Deactivated", count: data?.status_counts[s] })),
    setStatus: (s: StatusFilter) => sync({ status: s }),
    roleTiles: ROLES.map((r) => ({ role: r, label: `${ROLE_LABEL[r]}s`, value: counts[r], href: `/people?role=${r}${status === "deactivated" ? "&status=deactivated" : ""}` })),
    filters: [{ value: "all" as Filter, label: "All", count: data?.status_counts[status] }, ...ROLES.map((r) => ({ value: r as Filter, label: ROLE_LABEL[r], count: data ? counts[r] : undefined }))],
    filter,
    setFilter: (f: Filter) => sync({ filter: f }),
    query,
    setQuery: (q: string) => {
      setQuery(q);
      pendingQuery.current = q.trim() === urlQuery ? null : q.trim();
      sync({ q });
    },
    isFiltered: filter !== "all" || status !== "active" || query.trim() !== "",
    clear: () => {
      setQuery("");
      pendingQuery.current = urlQuery ? "" : null;
      router.replace(pathname, { scroll: false });
    },
    accounts: shownUsers.map((a) => ({
      ...a,
      roleLabel: ROLE_LABEL[a.role],
      scope: scope(a),
      isMe: a.id === me?.id,
      busy: action.isPending && action.variables?.id === a.id,
    })),
    actionError: action.error?.message ?? "",
    constituencies: data?.constituencies ?? [],
    isTenant: data?.is_tenant ?? false,

    // ⋯ menu → confirm dialog
    confirm,
    askReset: (account: Account) => setConfirm({ kind: "reset", account }),
    askToggle: (account: Account) => setConfirm({ kind: "toggle", account }),
    closeConfirm: () => setConfirm(null),
    runConfirm: () => {
      if (!confirm) return;
      const { kind, account } = confirm;
      if (kind === "reset") {
        action.mutate({
          id: account.id,
          run: () => adminApi.resetPassword(account.id).then((r) => setShown({ name: account.name, password: r.password })),
          refresh: false,
        });
      } else {
        action.mutate({ id: account.id, run: () => adminApi.toggleActive(account.id) });
      }
    },

    // leader constituencies dialog
    editing,
    startEdit: (account: Account) => {
      action.reset();
      setEditing({ account, selected: account.constituency_ids });
    },
    toggleEdit: (id: number) =>
      setEditing((cur) => cur && { ...cur, selected: cur.selected.includes(id) ? cur.selected.filter((x) => x !== id) : [...cur.selected, id] }),
    closeEdit: () => !action.isPending && setEditing(null),
    isSavingEdit: action.isPending && !!editing && action.variables?.id === editing.account.id,
    saveEdit: () => {
      if (!editing) return;
      const { account, selected } = editing;
      action.mutate({ id: account.id, run: () => adminApi.setConstituencies(account.id, selected) }, { onSuccess: () => setEditing(null) });
    },

    // create account dialog and the one-time password
    creating,
    openCreate: () => setCreating(true),
    closeCreate: () => setCreating(false),
    onCreated: async (created: AccountCreated) => {
      setCreating(false);
      await refresh();
      setShown({ name: created.name, password: created.password, phone: created.phone });
    },
    shown,
    copied: copy.isCopied(shown?.password ?? null),
    copyPassword: () => copy.copy(shown?.password ?? null),
    closeShown: () => setShown(null),
  };
}

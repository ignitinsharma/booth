"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authApi, meKey } from "@/features/auth/api";
import { modalRegistry, preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";

function TaskLoading() {
  return <><DialogHeader><DialogTitle>Create task</DialogTitle><DialogDescription>Preparing form…</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

function AnnouncementLoading() {
  return <><DialogHeader><DialogTitle>New announcement</DialogTitle><DialogDescription>Goes to booth phones and can ask people to acknowledge it</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

const CreateTask = dynamic(modalRegistry.createTask, { ssr: false, loading: TaskLoading });
const NewAnnouncement = dynamic(modalRegistry.newAnnouncement, { ssr: false, loading: AnnouncementLoading });

function ModalLifecycle() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current !== pathname) useModalStore.getState().close();
    previous.current = pathname;
  }, [pathname]);
  return null;
}

/** One persistent dialog boundary inside the root providers. */
export function ModalHost() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const modal = useModalStore((s) => s.modal);
  const close = useModalStore((s) => s.close);
  // The shells own the auth request. Observe their shared cache without
  // fetching /me or redirecting on public pages.
  const { data: me } = useQuery({ queryKey: meKey, queryFn: authApi.me, enabled: false });
  const canCreateTask = !!me?.permissions.includes("create_task");
  const canAnnounce = !!me?.permissions.includes("announce");
  const [busyState, setBusyState] = useState({ id: 0, busy: false });
  const busy = !!modal && busyState.id === modal.id && busyState.busy;

  useEffect(() => {
    if (!mounted || !canCreateTask) return;
    const idle = window.setTimeout(() => preloadModal("createTask"), 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canCreateTask]);
  useEffect(() => {
    if (mounted && me && modal?.name === "createTask" && !canCreateTask) close(modal.id);
    if (mounted && me && modal?.name === "newAnnouncement" && !canAnnounce) close(modal.id);
  }, [mounted, me, modal, canCreateTask, canAnnounce, close]);

  if (!mounted) return null;
  const allowed = modal?.name === "createTask" ? canCreateTask : modal?.name === "newAnnouncement" ? canAnnounce : false;
  return (
    <>
      <Suspense fallback={null}><ModalLifecycle /></Suspense>
      {modal && allowed && (
        <Dialog open onOpenChange={(open) => !open && !busy && close(modal.id)}>
          <DialogContent size="xl" showCloseButton={!busy} aria-modal="true">
            <Suspense fallback={modal.name === "createTask" ? <TaskLoading /> : <AnnouncementLoading />}>
              {modal.name === "createTask"
                ? <CreateTask key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                : <NewAnnouncement key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />}
            </Suspense>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

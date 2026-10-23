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

function MessageLoading() {
  return <><DialogHeader><DialogTitle>New message</DialogTitle><DialogDescription>One person, one booth team, or many booths at once</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

function ImportLoading() {
  return <><DialogHeader><DialogTitle>Import booths &amp; people</DialogTitle><DialogDescription>Hundreds of booths should never be typed by hand.</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading import tools…</p></>;
}

function PasswordLoading() {
  return <><DialogHeader><DialogTitle>Change password</DialogTitle><DialogDescription>You stay signed in on this device.</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

function ReportLoading() {
  return <><DialogHeader><DialogTitle>Report something</DialogTitle><DialogDescription>Your leader sees this immediately</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

function DailyLoading() {
  return <><DialogHeader><DialogTitle>Daily update</DialogTitle><DialogDescription>Tell your leader what you did today</DialogDescription></DialogHeader><p className="text-sm text-text-subtle">Loading form…</p></>;
}

const CreateTask = dynamic(modalRegistry.createTask, { ssr: false, loading: TaskLoading });
const NewAnnouncement = dynamic(modalRegistry.newAnnouncement, { ssr: false, loading: AnnouncementLoading });
const NewMessage = dynamic(modalRegistry.newMessage, { ssr: false, loading: MessageLoading });
const ImportData = dynamic(modalRegistry.importData, { ssr: false, loading: ImportLoading });
const ChangePassword = dynamic(modalRegistry.changePassword, { ssr: false, loading: PasswordLoading });
const ReportIssue = dynamic(modalRegistry.reportIssue, { ssr: false, loading: ReportLoading });
const DailyUpdate = dynamic(modalRegistry.dailyUpdate, { ssr: false, loading: DailyLoading });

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
  const canSendMessage = !!me?.permissions.includes("send_message");
  const canImport = !!me?.permissions.includes("import_data");
  const [busyState, setBusyState] = useState({ id: 0, busy: false });
  const busy = !!modal && busyState.id === modal.id && busyState.busy;

  useEffect(() => {
    if (!mounted || !canCreateTask) return;
    const idle = window.setTimeout(() => preloadModal("createTask"), 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canCreateTask]);
  useEffect(() => {
    if (!mounted) return;
    const idle = window.setTimeout(() => {
      if (canAnnounce) preloadModal("newAnnouncement");
      if (canSendMessage) preloadModal("newMessage");
      if (canImport) preloadModal("importData");
      if (me) preloadModal("changePassword");
      if (me?.role === "field") { preloadModal("reportIssue"); preloadModal("dailyUpdate"); }
    }, 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canAnnounce, canSendMessage, canImport, me]);
  useEffect(() => {
    if (mounted && me && modal?.name === "createTask" && !canCreateTask) close(modal.id);
    if (mounted && me && modal?.name === "newAnnouncement" && !canAnnounce) close(modal.id);
    if (mounted && me && modal?.name === "newMessage" && !canSendMessage) close(modal.id);
    if (mounted && me && modal?.name === "importData" && !canImport) close(modal.id);
    if (mounted && me && modal?.name === "reportIssue" && me.role !== "field") close(modal.id);
    if (mounted && me && modal?.name === "dailyUpdate" && me.role !== "field") close(modal.id);
  }, [mounted, me, modal, canCreateTask, canAnnounce, canSendMessage, canImport, close]);

  if (!mounted) return null;
  const allowed = modal?.name === "createTask" ? canCreateTask : modal?.name === "newAnnouncement" ? canAnnounce : modal?.name === "newMessage" ? canSendMessage : modal?.name === "importData" ? canImport : modal?.name === "changePassword" ? !!me : modal?.name === "reportIssue" || modal?.name === "dailyUpdate" ? me?.role === "field" : false;
  return (
    <>
      <Suspense fallback={null}><ModalLifecycle /></Suspense>
      {modal && allowed && (
        <Dialog open onOpenChange={(open) => !open && !busy && close(modal.id)}>
          <DialogContent size={modal.name === "importData" ? "2xl" : modal.name === "reportIssue" ? "lg" : modal.name === "dailyUpdate" ? "md" : "xl"} showCloseButton={!busy} aria-modal="true">
            <Suspense fallback={modal.name === "createTask" ? <TaskLoading /> : modal.name === "newAnnouncement" ? <AnnouncementLoading /> : modal.name === "newMessage" ? <MessageLoading /> : modal.name === "importData" ? <ImportLoading /> : modal.name === "changePassword" ? <PasswordLoading /> : modal.name === "reportIssue" ? <ReportLoading /> : <DailyLoading />}>
              {modal.name === "createTask"
                ? <CreateTask key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                : modal.name === "newAnnouncement"
                  ? <NewAnnouncement key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                  : modal.name === "newMessage"
                    ? <NewMessage key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                    : modal.name === "importData"
                      ? <ImportData key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                      : modal.name === "changePassword"
                        ? <ChangePassword key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                        : modal.name === "reportIssue"
                          ? <ReportIssue key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                          : <DailyUpdate key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />}
            </Suspense>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

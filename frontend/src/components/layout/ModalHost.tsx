"use client";

import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormFieldSkeleton, FormSectionSkeleton } from "@/components/shared/FormSkeletons";
import { SkeletonCard } from "@/components/shared/LoadingSkeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { DailyUpdateSkeleton, ReportIssueSkeleton } from "@/features/field/components/FieldFormSkeletons";
import { authApi, meKey } from "@/features/auth/api";
import { modalRegistry, preloadModal } from "@/lib/modal-registry";
import { useModalStore, type ActiveModal } from "@/lib/modal-store";

function ModalFormSkeleton({ label, fields = 2 }: { label: string; fields?: number }) {
  return <div role="status" aria-label={label} aria-busy="true" className="flex flex-col gap-4"><FormSectionSkeleton>{Array.from({ length: fields }, (_, i) => <FormFieldSkeleton key={i} shape={i === fields - 1 ? "textarea" : "input"} />)}</FormSectionSkeleton><Skeleton aria-hidden="true" className="h-10 w-28 rounded-lg" /></div>;
}

function TaskLoading() {
  return <><DialogHeader><DialogTitle>Create task</DialogTitle><DialogDescription>Preparing form…</DialogDescription></DialogHeader><ModalFormSkeleton label="Loading task form" fields={3} /></>;
}

function AnnouncementLoading() {
  return <><DialogHeader><DialogTitle>New announcement</DialogTitle><DialogDescription>Goes to booth phones and can ask people to acknowledge it</DialogDescription></DialogHeader><ModalFormSkeleton label="Loading announcement form" /></>;
}

function MessageLoading() {
  return <><DialogHeader><DialogTitle>New message</DialogTitle><DialogDescription>One person, one booth team, or many booths at once</DialogDescription></DialogHeader><ModalFormSkeleton label="Loading message form" /></>;
}

function ImportLoading() {
  return <><DialogHeader><DialogTitle>Import booths &amp; people</DialogTitle><DialogDescription>Hundreds of booths should never be typed by hand.</DialogDescription></DialogHeader><ModalFormSkeleton label="Loading import tools" /></>;
}

function PasswordLoading() {
  return <><DialogHeader><DialogTitle>Change password</DialogTitle><DialogDescription>You stay signed in on this device.</DialogDescription></DialogHeader><ModalFormSkeleton label="Loading password form" /></>;
}

function ReportLoading() {
  return <><DialogHeader><DialogTitle>Report something</DialogTitle><DialogDescription>Your leader sees this immediately</DialogDescription></DialogHeader><ReportIssueSkeleton /></>;
}

function DailyLoading() {
  return <><DialogHeader><DialogTitle>Daily update</DialogTitle><DialogDescription>Tell your leader what you did today</DialogDescription></DialogHeader><DailyUpdateSkeleton /></>;
}

function DetailLoading() {
  return <><DialogTitle className="sr-only">Task detail</DialogTitle><DialogDescription className="sr-only">Details and actions for this task</DialogDescription><div role="status" aria-label="Loading task detail" aria-busy="true"><SkeletonCard contentClassName="flex flex-col gap-3"><Skeleton className="h-4 w-48" /><Skeleton className="h-4 w-36" /><Skeleton className="h-16 w-full" /></SkeletonCard></div></>;
}

const CreateTask = dynamic(modalRegistry.createTask, { ssr: false, loading: TaskLoading });
const NewAnnouncement = dynamic(modalRegistry.newAnnouncement, { ssr: false, loading: AnnouncementLoading });
const NewMessage = dynamic(modalRegistry.newMessage, { ssr: false, loading: MessageLoading });
const ImportData = dynamic(modalRegistry.importData, { ssr: false, loading: ImportLoading });
const ChangePassword = dynamic(modalRegistry.changePassword, { ssr: false, loading: PasswordLoading });
const ReportIssue = dynamic(modalRegistry.reportIssue, { ssr: false, loading: ReportLoading });
const DailyUpdate = dynamic(modalRegistry.dailyUpdate, { ssr: false, loading: DailyLoading });
const TaskDetail = dynamic(modalRegistry.taskDetail, { ssr: false, loading: DetailLoading });
const FieldTaskDetail = dynamic(modalRegistry.fieldTaskDetail, { ssr: false, loading: DetailLoading });

function TaskDeepLinkReader({ staffAllowed, fieldAllowed }: { staffAllowed: boolean; fieldAllowed: boolean }) {
  const pathname = usePathname();
  const task = useSearchParams().get("task");
  const consumed = useRef<string | null>(null);
  useEffect(() => {
    if (task === null || (pathname !== "/tasks" && pathname !== "/user/tasks")) { consumed.current = null; return; }
    const allowed = pathname === "/tasks" ? staffAllowed : fieldAllowed;
    const signature = `${pathname}:${task}`;
    if (!allowed || consumed.current === signature) return;
    consumed.current = signature;
    if (pathname === "/tasks") useModalStore.getState().open("taskDetail", { id: Number(task), deepLink: task }, null);
    else useModalStore.getState().open("fieldTaskDetail", { id: Number(task), deepLink: task }, null);
  }, [pathname, task, staffAllowed, fieldAllowed]);
  return null;
}

function closeModal(modal: ActiveModal) {
  if ((modal.name === "taskDetail" || modal.name === "fieldTaskDetail") && modal.props.deepLink) {
    const url = new URL(window.location.href);
    const parent = modal.name === "taskDetail" ? "/tasks" : "/user/tasks";
    if (url.pathname === parent && url.searchParams.get("task") === modal.props.deepLink) {
      url.searchParams.delete("task");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }
  useModalStore.getState().close(modal.id);
}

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
      if (me && me.role !== "field") preloadModal("taskDetail");
      if (me?.role === "field") preloadModal("fieldTaskDetail");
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
    if (mounted && me && modal?.name === "taskDetail" && me.role === "field") close(modal.id);
    if (mounted && me && modal?.name === "fieldTaskDetail" && me.role !== "field") close(modal.id);
  }, [mounted, me, modal, canCreateTask, canAnnounce, canSendMessage, canImport, close]);

  if (!mounted) return null;
  const allowed = modal?.name === "createTask" ? canCreateTask : modal?.name === "newAnnouncement" ? canAnnounce : modal?.name === "newMessage" ? canSendMessage : modal?.name === "importData" ? canImport : modal?.name === "changePassword" ? !!me : modal?.name === "reportIssue" || modal?.name === "dailyUpdate" || modal?.name === "fieldTaskDetail" ? me?.role === "field" : modal?.name === "taskDetail" ? !!me && me.role !== "field" : false;
  return (
    <>
      <Suspense fallback={null}><ModalLifecycle /></Suspense>
      <Suspense fallback={null}><TaskDeepLinkReader staffAllowed={!!me && me.role !== "field"} fieldAllowed={me?.role === "field"} /></Suspense>
      {modal && allowed && (
        <Dialog open onOpenChange={(open) => !open && !busy && closeModal(modal)}>
          <DialogContent size={modal.name === "importData" ? "2xl" : modal.name === "reportIssue" ? "lg" : modal.name === "dailyUpdate" ? "md" : "xl"} className={modal.name === "taskDetail" || modal.name === "fieldTaskDetail" ? "pt-12" : undefined} showCloseButton={!busy} aria-modal="true">
            <Suspense fallback={modal.name === "createTask" ? <TaskLoading /> : modal.name === "newAnnouncement" ? <AnnouncementLoading /> : modal.name === "newMessage" ? <MessageLoading /> : modal.name === "importData" ? <ImportLoading /> : modal.name === "changePassword" ? <PasswordLoading /> : modal.name === "reportIssue" ? <ReportLoading /> : modal.name === "dailyUpdate" ? <DailyLoading /> : <DetailLoading />}>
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
                          : modal.name === "dailyUpdate"
                            ? <DailyUpdate key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                            : modal.name === "taskDetail"
                              ? <TaskDetail key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                              : <FieldTaskDetail key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} onCompleted={() => closeModal(modal)} />}
            </Suspense>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

"use client";

import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SkeletonDetail } from "@/components/skeleton/SkeletonDetail";
import { SkeletonField } from "@/components/skeleton/SkeletonField";
import { SkeletonForm } from "@/components/skeleton/SkeletonForm";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { authApi, meKey } from "@/features/auth/api";
import { issueOptionsQuery } from "@/features/issues/issue-options";
import { modalRegistry, preloadModal } from "@/lib/modal-registry";
import { useModalStore, type ActiveModal } from "@/lib/modal-store";

function FormLoading({ title, description }: { title: string; description: string }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <SkeletonForm>
        <SkeletonField />
        <SkeletonField variant="textarea" />
        <div className="flex justify-end gap-2">
          <SkeletonPill className="h-10 w-24" />
          <SkeletonPill className="h-10 w-32" />
        </div>
      </SkeletonForm>
    </>
  );
}

function TaskLoading() {
  return <FormLoading title="Create task" description="Preparing form…" />;
}

function IssueLoading() {
  return <FormLoading title="Report an issue" description="Preparing form…" />;
}

function AnnouncementLoading() {
  return <FormLoading title="New announcement" description="Goes to booth phones and can ask people to acknowledge it" />;
}

function ImportLoading() {
  return <FormLoading title="Import booths & people" description="Hundreds of booths should never be typed by hand." />;
}

function PasswordLoading() {
  return <FormLoading title="Change password" description="You stay signed in on this device." />;
}

function ReportLoading() {
  return <FormLoading title="Report something" description="Your leader sees this immediately" />;
}

function DailyLoading() {
  return <FormLoading title="Daily update" description="Tell your leader what you did today" />;
}

function DetailLoading() {
  return (
    <>
      <DialogTitle className="sr-only">Task detail</DialogTitle>
      <DialogDescription className="sr-only">Details and actions for this task</DialogDescription>
      <SkeletonDetail cards={2} rows={5} />
    </>
  );
}

const CreateTask = dynamic(modalRegistry.createTask, { ssr: false, loading: TaskLoading });
const CreateIssue = dynamic(modalRegistry.createIssue, { ssr: false, loading: IssueLoading });
const NewAnnouncement = dynamic(modalRegistry.newAnnouncement, { ssr: false, loading: AnnouncementLoading });
const NewGroup = dynamic(modalRegistry.newGroup, { ssr: false, loading: () => <FormLoading title="New group" description="Choose a name and members" /> });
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
  const queryClient = useQueryClient();
  const modal = useModalStore((s) => s.modal);
  const close = useModalStore((s) => s.close);
  // The shells own the auth request. Observe their shared cache without
  // fetching /me or redirecting on public pages.
  const { data: me } = useQuery({ queryKey: meKey, queryFn: authApi.me, enabled: false });
  const canCreateTask = !!me?.permissions.includes("create_task");
  const canReportIssue = !!me?.permissions.includes("report_issue");
  const canAnnounce = !!me?.permissions.includes("announce");
  const canSendMessage = !!me?.permissions.includes("send_message");
  const canImport = !!me?.permissions.includes("import_data");
  const [busyState, setBusyState] = useState({ id: 0, busy: false });
  const [closeGuard, setCloseGuard] = useState<{ id: number; request: () => void } | null>(null);
  const busy = !!modal && busyState.id === modal.id && busyState.busy;

  useEffect(() => {
    if (!mounted || !canCreateTask) return;
    const idle = window.setTimeout(() => preloadModal("createTask"), 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canCreateTask]);
  useEffect(() => {
    if (!mounted || !canReportIssue || me?.role === "field") return;
    const idle = window.setTimeout(() => {
      preloadModal("createIssue");
      void queryClient.prefetchQuery(issueOptionsQuery());
    }, 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canReportIssue, me?.role, queryClient]);
  useEffect(() => {
    if (!mounted) return;
    const idle = window.setTimeout(() => {
      if (canAnnounce) preloadModal("newAnnouncement");
      if (canImport) preloadModal("importData");
      if (me) preloadModal("changePassword");
      if (me?.role === "field") { preloadModal("reportIssue"); preloadModal("dailyUpdate"); }
      if (me && me.role !== "field") preloadModal("taskDetail");
      if (me?.role === "field") preloadModal("fieldTaskDetail");
    }, 1500);
    return () => window.clearTimeout(idle);
  }, [mounted, canAnnounce, canImport, me]);
  useEffect(() => {
    if (mounted && me && modal?.name === "createTask" && !canCreateTask) close(modal.id);
    if (mounted && me && modal?.name === "createIssue" && (!canReportIssue || me.role === "field")) close(modal.id);
    if (mounted && me && modal?.name === "newAnnouncement" && !canAnnounce) close(modal.id);
    if (mounted && me && modal?.name === "newGroup" && !canSendMessage) close(modal.id);
    if (mounted && me && modal?.name === "importData" && !canImport) close(modal.id);
    if (mounted && me && modal?.name === "reportIssue" && me.role !== "field" && me.role !== "admin") close(modal.id);
    if (mounted && me && modal?.name === "dailyUpdate" && me.role !== "field") close(modal.id);
    if (mounted && me && modal?.name === "taskDetail" && me.role === "field") close(modal.id);
    if (mounted && me && modal?.name === "fieldTaskDetail" && me.role !== "field") close(modal.id);
  }, [mounted, me, modal, canCreateTask, canReportIssue, canAnnounce, canSendMessage, canImport, close]);

  if (!mounted) return null;
  const allowed = modal?.name === "createTask" ? canCreateTask : modal?.name === "createIssue" ? canReportIssue && me?.role !== "field" : modal?.name === "newAnnouncement" ? canAnnounce : modal?.name === "newGroup" ? canSendMessage : modal?.name === "importData" ? canImport : modal?.name === "changePassword" ? !!me : modal?.name === "reportIssue" ? me?.role === "field" || me?.role === "admin" : modal?.name === "dailyUpdate" || modal?.name === "fieldTaskDetail" ? me?.role === "field" : modal?.name === "taskDetail" ? !!me && me.role !== "field" : false;
  return (
    <>
      <Suspense fallback={null}><ModalLifecycle /></Suspense>
      <Suspense fallback={null}><TaskDeepLinkReader staffAllowed={!!me && me.role !== "field"} fieldAllowed={me?.role === "field"} /></Suspense>
      {modal && allowed && (
        <Dialog open onOpenChange={(open) => {
          if (open || busy) return;
          if (modal.name === "dailyUpdate" && closeGuard?.id === modal.id) closeGuard.request();
          else closeModal(modal);
        }}>
          <DialogContent size={modal.name === "importData" ? "2xl" : modal.name === "reportIssue" ? "lg" : modal.name === "dailyUpdate" ? "md" : "xl"} className={modal.name === "taskDetail" || modal.name === "fieldTaskDetail" ? "pt-12" : undefined} showCloseButton={!busy} aria-modal="true">
            <Suspense fallback={modal.name === "createTask" ? <TaskLoading /> : modal.name === "createIssue" ? <IssueLoading /> : modal.name === "newAnnouncement" ? <AnnouncementLoading /> : modal.name === "newGroup" ? <FormLoading title="New group" description="Choose a name and members" /> : modal.name === "importData" ? <ImportLoading /> : modal.name === "changePassword" ? <PasswordLoading /> : modal.name === "reportIssue" ? <ReportLoading /> : modal.name === "dailyUpdate" ? <DailyLoading /> : <DetailLoading />}>
              {modal.name === "createTask"
                ? <CreateTask key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                : modal.name === "createIssue"
                  ? <CreateIssue key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                : modal.name === "newAnnouncement"
                  ? <NewAnnouncement key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                  : modal.name === "newGroup"
                      ? <NewGroup key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                    : modal.name === "importData"
                      ? <ImportData key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                      : modal.name === "changePassword"
                        ? <ChangePassword key={modal.id} modalId={modal.id} onBusyChange={setBusyState} />
                        : modal.name === "reportIssue"
                          ? <ReportIssue key={modal.id} context={modal.props} modalId={modal.id} onBusyChange={setBusyState} />
                          : modal.name === "dailyUpdate"
                            ? <DailyUpdate key={modal.id} modalId={modal.id} onBusyChange={setBusyState} onCloseGuardChange={setCloseGuard} />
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

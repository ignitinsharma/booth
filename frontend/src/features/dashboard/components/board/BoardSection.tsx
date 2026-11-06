"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Gadget } from "@/components/shared/Gadget";
import { PageTabs } from "@/components/ui/page-tabs";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { useMe } from "@/features/auth/hooks/useMe";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";

function BoardLoading({ count = 3 }: { count?: number }) {
  return (
    <SkeletonRegion
      label="Loading board"
      className={`flex gap-2 overflow-hidden lg:grid ${count === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="h-[552px] w-5/6 shrink-0 rounded-xl bg-surface-sunken p-2 sm:w-[46%] lg:w-auto"
        >
          <SkeletonLine className="h-4 w-24" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 3 }, (_, j) => (
              <div
                key={j}
                className="h-28 rounded-lg border border-border bg-surface p-3"
              >
                <SkeletonLine className="h-4 w-3/4" />
                <SkeletonLine className="mt-2 h-3 w-1/2" />
                <SkeletonLine className="mt-3 h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}
function PeopleLoading() {
  return (
    <SkeletonRegion label="Loading people" className="h-[552px] overflow-hidden bg-surface">
      <SkeletonLine className="mb-3 h-3 w-28" />
      <div className="h-10 border-b border-border px-3 py-3">
        <SkeletonLine className="h-3 w-24" />
      </div>
      {Array.from({ length: 11 }, (_, i) => (
        <div
          key={i}
          className="flex h-11 items-center gap-4 border-b border-border px-3"
        >
          <SkeletonLine className="h-6 w-6 rounded-full" />
          <SkeletonLine className="h-3 w-32" />
          <SkeletonLine className="ml-auto h-3 w-24" />
        </div>
      ))}
    </SkeletonRegion>
  );
}
function AnnouncementsLoading() {
  return <BoardLoading count={1} />;
}
const Tasks = dynamic(
  () => import("./boards/tasks.config").then((m) => m.TasksBoard),
  { loading: () => <BoardLoading count={4} /> },
);
const People = dynamic(
  () => import("./boards/people.config").then((m) => m.PeopleBoard),
  { loading: PeopleLoading },
);
const Issues = dynamic(
  () => import("./boards/issues.config").then((m) => m.IssuesBoard),
  { loading: () => <BoardLoading /> },
);
const Announcements = dynamic(
  () =>
    import("./boards/announcements.config").then((m) => m.AnnouncementsBoard),
  { loading: AnnouncementsLoading },
);
const TABS = [
  { value: "tasks", label: "Tasks" },
  { value: "people", label: "People" },
  { value: "issues", label: "Issues" },
  { value: "announcements", label: "Announcements" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export function BoardSection({ taskBoardReady = true }: { taskBoardReady?: boolean }) {
  const [tab, setTab] = useState<Tab>("tasks");
  const { can } = useMe();
  return (
    <Gadget
      title="Operations board"
      className="col-span-12 border-0"
      padding="none"
      headerClassName="flex-wrap gap-2"
      actionsClassName="w-full flex-wrap justify-between gap-2 md:w-auto md:justify-end"
      actions={
        <>
          <div className="flex items-center gap-2">
            {tab === "tasks" && can("create_task") && (
              <CreateTaskButton size="sm">New task</CreateTaskButton>
            )}
          </div>
          <PageTabs
            items={[...TABS]}
            value={tab}
            onChange={setTab}
            label="Operations board tabs"
            variant="segmented"
          />
        </>
      }
    >
      <div
        role="tabpanel"
        aria-label={TABS.find((item) => item.value === tab)?.label}
        className="p-4"
      >
        {tab === "tasks" ? (
          taskBoardReady ? <Tasks /> : <BoardLoading count={4} />
        ) : tab === "people" ? (
          <People />
        ) : tab === "issues" ? (
          <Issues />
        ) : (
          <Announcements />
        )}
      </div>
    </Gadget>
  );
}

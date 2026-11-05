"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Gadget } from "@/components/shared/Gadget";
import { PageTabs } from "@/components/ui/page-tabs";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";

function BoardLoading() { return <SkeletonRegion label="Loading board" className="flex gap-4 overflow-hidden md:grid md:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-[568px] w-5/6 shrink-0 rounded-xl border border-border bg-page p-4 sm:w-1/2 md:w-auto"><SkeletonLine className="h-5 w-24" /><div className="mt-6 space-y-3">{Array.from({ length: 3 }, (_, j) => <div key={j} className="h-28 rounded-xl border border-border bg-surface p-4"><SkeletonLine className="h-4 w-3/4" /></div>)}</div></div>)}</SkeletonRegion>; }
function ListLoading() { return <SkeletonRegion label="Loading list" className="h-[568px] rounded-xl border border-border bg-page p-4"><SkeletonLine className="h-5 w-28" /><div className="mt-6 space-y-3">{Array.from({ length: 5 }, (_, i) => <SkeletonLine key={i} className="h-10 w-full" />)}</div></SkeletonRegion>; }
const Tasks = dynamic(() => import("./boards/tasks.config").then((m) => m.TasksBoard), { loading: BoardLoading });
const People = dynamic(() => import("./boards/people.config").then((m) => m.PeopleBoard), { loading: ListLoading });
const Issues = dynamic(() => import("./boards/issues.config").then((m) => m.IssuesBoard), { loading: BoardLoading });
const Announcements = dynamic(() => import("./boards/announcements.config").then((m) => m.AnnouncementsBoard), { loading: ListLoading });
const TABS = [{ value: "tasks", label: "Tasks" }, { value: "people", label: "People" }, { value: "issues", label: "Issues" }, { value: "announcements", label: "Announcements" }] as const;
type Tab = (typeof TABS)[number]["value"];

export function BoardSection() {
  const [tab, setTab] = useState<Tab>("tasks");
  return <Gadget title="Operations board" className="col-span-12" padding="none">
    <PageTabs items={[...TABS]} value={tab} onChange={setTab} label="Operations board tabs" />
    <div role="tabpanel" aria-label={TABS.find((item) => item.value === tab)?.label} className="p-4">
      {tab === "tasks" ? <Tasks /> : tab === "people" ? <People /> : tab === "issues" ? <Issues /> : <Announcements />}
    </div>
  </Gadget>;
}

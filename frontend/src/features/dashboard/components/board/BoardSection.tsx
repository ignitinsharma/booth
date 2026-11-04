"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Gadget } from "@/components/shared/Gadget";
import { PageTabs } from "@/components/ui/page-tabs";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";

function BoardLoading() { return <SkeletonRegion label="Loading board" className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-[568px] rounded-xl border border-border bg-page p-4"><SkeletonLine className="h-5 w-24" /></div>)}</SkeletonRegion>; }
const Tasks = dynamic(() => import("./boards/tasks.config").then((m) => m.TasksBoard), { loading: BoardLoading });
const People = dynamic(() => import("./boards/people.config").then((m) => m.PeopleBoard), { loading: BoardLoading });
const Issues = dynamic(() => import("./boards/issues.config").then((m) => m.IssuesBoard), { loading: BoardLoading });
const Announcements = dynamic(() => import("./boards/announcements.config").then((m) => m.AnnouncementsBoard), { loading: BoardLoading });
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

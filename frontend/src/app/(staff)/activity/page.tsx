import { Suspense } from "react";
import { ActivityScreen } from "@/features/activity/components/ActivityScreen";

export default function ActivityPage() {
  return <Suspense><ActivityScreen /></Suspense>;
}

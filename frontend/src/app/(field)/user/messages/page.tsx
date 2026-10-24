import { Suspense } from "react";
import { MessagesScreen } from "@/features/messages/components/MessagesScreen";

export default function MessagesPage() {
  return <Suspense><MessagesScreen /></Suspense>;
}

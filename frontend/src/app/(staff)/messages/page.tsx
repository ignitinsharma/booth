import { Suspense } from "react";
import { MessagesScreen } from "@/features/messages";

// Suspense: the screen reads ?thread=, which needs a boundary with Cache Components
export default function MessagesPage() {
  return (
    <Suspense>
      <MessagesScreen />
    </Suspense>
  );
}

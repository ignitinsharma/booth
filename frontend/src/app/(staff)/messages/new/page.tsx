import { Suspense } from "react";
import { MessagesScreen } from "@/features/messages/components/MessagesScreen";
import { NewMessageDialog } from "@/features/messages/components/NewMessageDialog";

// Suspense: the screen reads ?to=, ?person= and ?booth=, which needs a boundary with Cache Components
export default function NewMessagePage() {
  return (
    <Suspense>
      <MessagesScreen />
      <NewMessageDialog />
    </Suspense>
  );
}

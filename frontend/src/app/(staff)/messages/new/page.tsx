import { Suspense } from "react";
import { NewMessageScreen } from "@/features/messages/components/NewMessageScreen";

// Suspense: the screen reads ?to=, ?person= and ?booth=, which needs a boundary with Cache Components
export default function NewMessagePage() {
  return (
    <Suspense>
      <NewMessageScreen />
    </Suspense>
  );
}

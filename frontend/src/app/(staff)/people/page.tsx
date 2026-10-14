import { Suspense } from "react";
import { PeopleListScreen } from "@/features/people";

// Suspense: the screen reads ?filter= and ?q=, which needs a boundary with Cache Components
export default function PeoplePage() {
  return (
    <Suspense>
      <PeopleListScreen />
    </Suspense>
  );
}

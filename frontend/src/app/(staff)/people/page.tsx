import { Suspense } from "react";
import { PeopleScreen } from "@/features/people/components/PeopleScreen";

// Suspense: the screen reads the role plus ?filter=/?role= and ?q=, which needs a boundary with Cache Components
export default function PeoplePage() {
  return (
    <Suspense>
      <PeopleScreen />
    </Suspense>
  );
}

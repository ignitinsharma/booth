import { Suspense } from "react";
import { SearchScreen } from "@/features/search/components/SearchScreen";

// Suspense: the screen reads ?q=, which needs a boundary with Cache Components
export default function SearchPage() {
  return (
    <Suspense>
      <SearchScreen />
    </Suspense>
  );
}

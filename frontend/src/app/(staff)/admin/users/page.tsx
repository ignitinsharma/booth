import { Suspense } from "react";
import { UsersScreen } from "@/features/admin";

// Suspense: the screen reads ?role= and ?q=, which needs a boundary with Cache Components
export default function AdminUsersPage() {
  return (
    <Suspense>
      <UsersScreen />
    </Suspense>
  );
}

import { Suspense } from "react";
import { LoginScreen } from "@/features/auth/components/LoginScreen";

// Suspense: the screen reads ?next=, which needs a boundary with Cache Components
export default function AdminLoginPage() {
  return (
    <Suspense>
      <LoginScreen variant="admin" />
    </Suspense>
  );
}

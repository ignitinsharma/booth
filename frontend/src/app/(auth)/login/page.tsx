import { Suspense } from "react";
import { LoginScreen } from "@/features/auth/components/LoginScreen";

// Suspense: the screen reads ?next=, which needs a boundary with Cache Components
export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen variant="staff" />
    </Suspense>
  );
}

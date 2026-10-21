import { Suspense } from "react";
import { ForgotPasswordScreen } from "@/features/auth/components/ForgotPasswordScreen";

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordScreen />
    </Suspense>
  );
}

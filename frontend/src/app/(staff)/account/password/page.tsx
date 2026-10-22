import { AccountScreen } from "@/features/auth/components/AccountScreen";
import { PasswordDialog } from "@/features/auth/components/PasswordDialog";

export default function ChangePasswordPage() {
  return <><AccountScreen /><PasswordDialog parentHref="/account" /></>;
}

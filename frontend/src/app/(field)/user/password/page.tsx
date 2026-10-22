import { FieldMeScreen } from "@/features/field/components/FieldMeScreen";
import { PasswordDialog } from "@/features/auth/components/PasswordDialog";

export default function FieldPasswordPage() {
  return <><FieldMeScreen /><PasswordDialog parentHref="/user/me" /></>;
}

import { PasswordDialog } from "@/features/auth/components/PasswordDialog";

// Intercepts client-side links to /user/password and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(field)/user/password page.
export default function PasswordModal() {
  return <PasswordDialog />;
}

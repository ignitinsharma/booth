import { PasswordDialog } from "@/features/auth/components/PasswordDialog";

// Intercepts client-side links to /account/password and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(staff)/account/password page.
export default function PasswordModal() {
  return <PasswordDialog />;
}

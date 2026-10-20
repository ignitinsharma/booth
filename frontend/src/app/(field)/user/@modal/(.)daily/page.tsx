import { DailyUpdateDialog } from "@/features/field/components/DailyUpdateDialog";

// Intercepts client-side links to /user/daily and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(field)/user/daily page.
export default function DailyUpdateModal() {
  return <DailyUpdateDialog />;
}

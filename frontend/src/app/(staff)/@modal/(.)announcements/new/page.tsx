import { NewAnnouncementDialog } from "@/features/announcements/components/NewAnnouncementDialog";

// Intercepts client-side links to /announcements/new and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(staff)/announcements/new page.
export default function NewAnnouncementModal() {
  return <NewAnnouncementDialog />;
}

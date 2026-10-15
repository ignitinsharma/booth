/** Build phases shown on /admin/roadmap. Fixed text; update it here as phases ship. */
export const PHASES: { title: string; tone: "green" | "orange" | "grey"; items: string[] }[] = [
  {
    title: "Phase 1 · built",
    tone: "green",
    items: [
      "Login and roles", "Booths, constituencies", "People assigned to one or more booths", "Task assign and complete",
      "Issue reporting and workflow", "Messaging (booth + direct)", "Announcements with acknowledgement", "Leader dashboard",
      "Offline capture (text forms)", "Audit log", "CSV import and export", "Daily updates", "Booth health score",
    ],
  },
  {
    title: "Phase 2 · next",
    tone: "orange",
    items: ["SMS / WhatsApp OTP login", "Push notifications", "Offline photo & voice queue", "Punjabi / Hindi interface", "Bulk task assignment", "Excel (.xlsx) export"],
  },
  {
    title: "Phase 3",
    tone: "grey",
    items: ["Booth map", "Automated alerts", "Voice transcription & translation", "AI-generated summaries", "Predictive booths-needing-attention"],
  },
];

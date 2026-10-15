/** GET /api/v1/m/home (app/routers/api.py) */
export type FieldBooth = { id: number; number: number; village: string };
export type FieldHome = {
  greeting: string;
  first_name: string;
  covers: string;
  booths: FieldBooth[];
  booth: FieldBooth | null;
  pending: number;
  open_issues: number;
  streak: number;
  updated_today: boolean;
  unread: number;
  announcements: { id: number; title: string; body: string; priority: "normal" | "high" | "urgent"; require_ack: boolean; when: string }[];
};

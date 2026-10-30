/** GET /api/v1/announcements (AnnouncementOut in app/routers/api.py) */
export type Announcement = {
  id: number;
  title: string;
  body: string;
  priority: "normal" | "high" | "urgent";
  audience: string;
  when: string;
  relative_time?: string | null;
  created_by: string | null;
  require_ack: boolean;
  acknowledged: number;
  recipients: number;
};

export type Audience = "everyone" | "selected" | "contacts";

export type AnnouncementInput = {
  title: string;
  body: string;
  audience: Audience;
  booth_ids: number[];
  priority: Announcement["priority"];
  require_ack: boolean;
};

/** The few booth fields the audience picker needs (GET /api/v1/booths). */
export type BoothChoice = { id: number; number: number; village: string };

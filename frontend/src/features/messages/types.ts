/** GET /api/v1/messages/threads and /threads/{id} (app/routers/api.py) */
export type ThreadSummary = {
  id: number;
  title: string;
  subtitle: string;
  kind: "booth" | "direct";
  booth_id: number | null;
  last: string | null;
  when: string;
  unread: number;
};

export type ChatMessage = { id: number; body: string; sender: string; sender_id: number | null; mine: boolean; when: string; created_at: string };

export type Thread = {
  id: number;
  title: string;
  subtitle: string;
  kind: "booth" | "direct";
  booth_id: number | null;
  timezone: string;
  messages: ChatMessage[];
};

/** GET /api/v1/messages/new-options and POST /api/v1/messages (app/routers/api.py) */
export type Audience = "person" | "booth" | "several" | "everyone";
export type NewMessageOptions = {
  booths: { id: number; number: number; village: string; people: number }[];
  people: { id: number; name: string; booths: string }[];
};
export type NewMessageInput = { to: Audience; body: string; person_id?: number; booth_ids?: number[] };

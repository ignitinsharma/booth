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

export type ChatMessage = { id: number; body: string; sender: string; mine: boolean; when: string };

export type Thread = {
  id: number;
  title: string;
  subtitle: string;
  kind: "booth" | "direct";
  booth_id: number | null;
  messages: ChatMessage[];
};

/** GET /api/v1/messages/threads and /threads/{id}. */
export type ThreadSummary = {
  id: number;
  title: string;
  subtitle: string;
  kind: "booth" | "direct" | "group";
  booth_id: number | null;
  name: string | null;
  member_count: number;
  last_at: string | null;
  search_phone: string | null;
  direct_person_id: number | null;
  last: string | null;
  when: string;
  unread: number;
};

export type ChatMessage = { id: number; body: string; sender: string; sender_id: number | null; mine: boolean; when: string; created_at: string };

export type Thread = {
  id: number;
  title: string;
  subtitle: string;
  kind: "booth" | "direct" | "group";
  booth_id: number | null;
  name: string | null;
  member_count: number;
  last_at: string | null;
  search_phone: string | null;
  members: { id: number; name: string; role: string }[];
  can_manage: boolean;
  timezone: string;
  messages: ChatMessage[];
};

export type MessageDirectory = {
  people: { id: number; name: string; phone: string | null; role: string; booths: number[] }[];
  booths: { id: number; number: number; village: string }[];
};

export type InboxPerson = MessageDirectory["people"][number] & { thread?: ThreadSummary; selected: boolean };
export type InboxBooth = MessageDirectory["booths"][number] & { selected: boolean };
export type InboxGroup = ThreadSummary & { selected: boolean };

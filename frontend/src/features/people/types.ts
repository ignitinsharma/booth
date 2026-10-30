import type { ActivityItem } from "@/components/shared/ActivityList";
import type { TaskStatus } from "@/lib/status";

/** GET /api/v1/people (PersonOut in app/routers/api.py) */
export type Person = {
  id: number;
  name: string;
  phone: string;
  is_active: boolean;
  can_toggle_active: boolean;
  booths: number[];
  booths_label: string;
  tasks_done: number;
  tasks_total: number;
  last_seen: string;
};

/** GET /api/v1/people/{id} (PersonDetailOut in app/routers/api.py) */
export type PersonDetail = {
  id: number;
  name: string;
  phone: string;
  is_active: boolean;
  can_toggle_active: boolean;
  last_seen: string;
  booths_label: string;
  booths: { id: number; number: number; village: string; is_contact: boolean; visible: boolean }[];
  tasks: { id: number; title: string; booth_number: number; status: TaskStatus; due: string }[];
  tasks_done: number;
  feed: ActivityItem[];
};

/** GET /api/v1/assign/options and POST /api/v1/assign (app/routers/api.py) */
export type AssignOptions = {
  booths: { id: number; number: number; village: string; covered: boolean }[];
  people: { id: number; name: string; phone: string; booth_ids: number[] }[];
};
export type Contact = "none" | "first" | "all";
export type AssignInput = { person_id?: number; new_name?: string; new_phone?: string; booth_ids: number[]; contact: Contact };
export type AssignResult = { person_id: number; booths: number[]; temp_password: string | null };

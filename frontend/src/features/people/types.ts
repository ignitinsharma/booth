import type { ActivityItem } from "@/components/shared/ActivityList";
import type { TaskStatus } from "@/lib/status";

/** GET /api/v1/people (PersonOut in app/routers/api.py) */
export type Person = {
  id: number;
  name: string;
  phone: string;
  is_active: boolean;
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
  last_seen: string;
  booths_label: string;
  booths: { id: number; number: number; village: string; is_contact: boolean; visible: boolean }[];
  tasks: { id: number; title: string; booth_number: number; status: TaskStatus; due: string }[];
  tasks_done: number;
  feed: ActivityItem[];
};

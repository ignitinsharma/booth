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

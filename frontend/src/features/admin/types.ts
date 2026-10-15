/** GET /api/v1/admin/org (app/routers/api.py) */
export type Org = {
  name: string;
  constituencies: { id: number; name: string; booths: number }[];
  totals: { constituencies: number; booths: number; people: number; assignments: number };
};

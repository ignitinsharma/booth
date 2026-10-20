import type { IssueStatus, TaskStatus } from "@/lib/status";

/** GET /api/v1/search (SearchOut in app/routers/api.py) */

export type SearchResults = {
  q: string;
  booths: { id: number; number: number; village: string; constituency: string; people: number }[];
  people: { id: number; name: string; phone: string; booths: string }[];
  tasks: {
    id: number;
    title: string;
    booth_id: number;
    booth_number: number;
    assignee: string | null;
    status: TaskStatus;
    priority: string;
  }[];
  issues: { id: number; booth_number: number; text: string; status: IssueStatus; priority: string; when: string }[];
};

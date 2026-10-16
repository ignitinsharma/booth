import { Check, CircleAlert, CircleCheck, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  ok: boolean;
  title: string;
  counts: string;
  errors: { line: number; message: string }[];
  moreErrors: number;
  credentials: { name: string; phone: string; password: string }[];
  copied: boolean;
  onCopy: () => void;
};

export function ImportResultCard(p: Props) {
  return (
    <div role="status" className={cn("flex flex-col gap-3 rounded-md border-l-4 bg-neutral-subtle p-4", p.ok ? "border-success" : "border-danger")}>
      <div className="flex items-start gap-2">
        {p.ok ? <CircleCheck size={18} className="mt-0.5 shrink-0 text-success" /> : <CircleAlert size={18} className="mt-0.5 shrink-0 text-danger" />}
        <div className="min-w-0">
          <p className="text-sm font-medium break-words text-text">{p.title}</p>
          <p className="text-xs text-text-subtle">{p.counts}</p>
        </div>
      </div>

      {p.errors.length > 0 && (
        <>
          <p className="text-sm text-text">Fix these rows and upload again. Nothing is created until every row is valid.</p>
          <div className="max-h-72 overflow-y-auto rounded-md bg-surface">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-xs text-text-subtlest">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Line</th>
                  <th className="px-3 py-2 text-left font-medium">Problem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {p.errors.map((e, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 align-top tabular-nums text-text-subtle">{e.line}</td>
                    <td className="px-3 py-2 text-text">{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {p.moreErrors > 0 && <p className="text-xs text-text-subtle">…and {p.moreErrors} more</p>}
        </>
      )}

      {p.credentials.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-text">Temporary passwords, shown only once</p>
              <p className="text-xs text-text-subtle">Copy these now and share each one privately.</p>
            </div>
            <Button variant="outline" size="sm" onClick={p.onCopy}>
              {p.copied ? <Check /> : <Copy />} {p.copied ? "Copied" : "Copy all"}
            </Button>
          </div>
          <div className="max-h-72 overflow-auto rounded-md bg-surface">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-xs text-text-subtlest">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Name</th>
                  <th className="px-3 py-2 text-left font-medium">Phone</th>
                  <th className="px-3 py-2 text-left font-medium">Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {p.credentials.map((c) => (
                  <tr key={c.phone}>
                    <td className="px-3 py-2 text-text">{c.name}</td>
                    <td className="px-3 py-2 tabular-nums text-text-subtle">{c.phone}</td>
                    <td className="px-3 py-2 font-mono text-text">{c.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

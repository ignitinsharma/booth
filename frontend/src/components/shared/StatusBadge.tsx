import { Lozenge } from "@/components/ui/lozenge";
import { TASK_BUCKET, type TaskBucket } from "@/lib/status";

/** A task's urgency bucket as a lozenge. Never colour-only: the label always shows. */
export function StatusBadge({ bucket, className }: { bucket: TaskBucket; className?: string }) {
  const b = TASK_BUCKET[bucket];
  return (
    <Lozenge tone={b.tone} className={className}>
      {b.label}
    </Lozenge>
  );
}

import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";

/** The left half of the auth split screen. Static product illustration, no live data. */
export function AuthHero() {
  return (
    <aside className="bg-grid-pattern hidden min-h-dvh flex-col justify-between gap-12 border-r border-border bg-surface p-10 lg:flex xl:p-14">
      <div className="flex items-center gap-3">
        <Image src="/icon.svg" alt="" width={40} height={40} className="rounded-lg" loading="eager" />
        <span>
          <span className="block text-sm font-semibold text-text">BoothOps</span>
          <span className="block text-xs text-text-subtlest">Field operations</span>
        </span>
      </div>

      <div className="flex max-w-lg flex-col gap-6">
        <p className="text-xs font-medium uppercase tracking-wider text-text-subtlest">Every booth, covered</p>
        <h2 className="text-4xl font-bold leading-tight tracking-tight text-text xl:text-5xl">
          Run the ground game from one clear view.
        </h2>
        <p className="text-base leading-relaxed text-text-subtle">
          Booths, people, tasks and issues stay in one place, so your team knows what needs attention next.
        </p>

        <div aria-hidden className="pt-2">
          <Card className="max-w-sm gap-4 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text">Booth 14 · Rampura</p>
                <p className="text-xs text-text-subtlest">Ludhiana · 1,240 electors</p>
              </div>
              <Badge variant="outline" className="rounded-full border-transparent bg-success-subtle text-success-subtle-text">
                Good
              </Badge>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-subtle">Booth health</span>
                <span className="font-medium tabular-nums text-text">82/100</span>
              </div>
              <ProgressBar value={82} tone="green" aria-label="Booth health 82 out of 100" />
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-center">
              <div>
                <p className="text-xs text-text-subtlest">People</p>
                <p className="text-sm font-semibold tabular-nums text-text">4</p>
              </div>
              <div>
                <p className="text-xs text-text-subtlest">Open tasks</p>
                <p className="text-sm font-semibold tabular-nums text-text">3</p>
              </div>
              <div>
                <p className="text-xs text-text-subtlest">Issues</p>
                <p className="text-sm font-semibold tabular-nums text-text">1</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <p className="max-w-md text-xs leading-relaxed text-text-subtlest">
        Built for campaign managers, supervisors and field workers.
      </p>
    </aside>
  );
}

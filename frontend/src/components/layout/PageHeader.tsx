import { Breadcrumbs } from "./Breadcrumbs";

type Props = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Kept for pages that have not moved to the description prop yet. */
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

/**
 * Shared page heading. Pass a title, optional description, and optional right-side actions.
 * Keep it outside data-state branches so the page heading stays in place while data changes.
 */
export function PageHeader({ title, description, eyebrow, actions, className }: Props) {
  return (
    <div className={className}>
      <Breadcrumbs />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-full min-w-0">
          <h1 className="text-2xl leading-snug font-bold tracking-tight text-text md:text-[28px]">{title}</h1>
          {(description ?? eyebrow) && <div className="mt-1 text-sm leading-relaxed text-text-subtle">{description ?? eyebrow}</div>}
        </div>
        {actions && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end">{actions}</div>}
      </div>
    </div>
  );
}

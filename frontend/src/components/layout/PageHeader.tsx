import { Breadcrumbs } from "./Breadcrumbs";

type Props = {
  /** One line under the title (context, date, counts). */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
};

/** Breadcrumbs → page title (24px) with actions on the right → description (DESIGN.md §3). */
export function PageHeader({ eyebrow, title, actions }: Props) {
  return (
    <div>
      <Breadcrumbs />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-full min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-text">{title}</h1>
          {eyebrow && <p className="mt-1 text-sm text-text-subtle">{eyebrow}</p>}
        </div>
        {actions && <div className="flex min-w-0 flex-auto flex-wrap items-center justify-end gap-2 sm:flex-nowrap">{actions}</div>}
      </div>
    </div>
  );
}

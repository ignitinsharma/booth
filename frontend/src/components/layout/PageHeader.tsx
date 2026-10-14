type Props = { eyebrow?: React.ReactNode; title: React.ReactNode; actions?: React.ReactNode };

/** Page title block: small eyebrow line, large title, optional actions on the right. */
export function PageHeader({ eyebrow, title, actions }: Props) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-full shrink-0">
        {eyebrow && <p className="text-base text-ink-muted">{eyebrow}</p>}
        <h1 className="text-3xl font-medium tracking-tight text-ink md:text-4xl">{title}</h1>
      </div>
      {actions && <div className="flex min-w-0 flex-auto flex-wrap items-center justify-end gap-2 sm:flex-nowrap">{actions}</div>}
    </div>
  );
}

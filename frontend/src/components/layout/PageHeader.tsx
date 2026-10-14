type Props = { eyebrow?: React.ReactNode; title: React.ReactNode; actions?: React.ReactNode };

/** Page title block: small eyebrow line, large title, optional actions on the right. */
export function PageHeader({ eyebrow, title, actions }: Props) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-base text-ink-muted">{eyebrow}</p>}
        <h1 className="text-3xl font-medium tracking-tight text-ink md:text-4xl">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

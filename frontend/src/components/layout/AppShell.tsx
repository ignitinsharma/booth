type Props = {
  topbar: React.ReactNode;
  sidebar: React.ReactNode;
  bottomNav: React.ReactNode;
  /** Phone-only overlay (the sidebar drawer); portals itself. */
  mobileNav?: React.ReactNode;
  /** Full-width strip pinned under the top bar (e.g. the field app's offline notice). */
  banner?: React.ReactNode;
  children: React.ReactNode;
};

/** Jira-style frame (DESIGN.md §3): white top bar, labeled sidebar (desktop) or bottom bar (phone), grey page. */
export function AppShell({ topbar, sidebar, bottomNav, mobileNav, banner, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <div className="sticky top-0 z-40">{topbar}</div>
      <div className="flex flex-1">
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 border-r border-border bg-surface md:block">{sidebar}</aside>
        <main className="min-w-0 flex-1">
          {banner}
          <div className="px-4 pt-6 pb-24 md:px-6 md:pb-8">
            <div className="mx-auto max-w-360">{children}</div>
          </div>
        </main>
      </div>
      <div className="md:hidden">{bottomNav}</div>
      {mobileNav}
    </div>
  );
}

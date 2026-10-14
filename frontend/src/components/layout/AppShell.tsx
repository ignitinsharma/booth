type Props = {
  topbar: React.ReactNode;
  rail: React.ReactNode;
  bottomNav: React.ReactNode;
  children: React.ReactNode;
};

/** Frosted shell on the gradient backdrop: top bar, icon rail (desktop) or bottom nav (phone), content. */
export function AppShell({ topbar, rail, bottomNav, children }: Props) {
  return (
    <div className="app-backdrop min-h-dvh md:p-6">
      <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col bg-canvas/90 backdrop-blur-xl md:min-h-[calc(100dvh-3rem)] md:rounded-shell md:shadow-pop">
        {topbar}
        <div className="flex flex-1 gap-6 px-4 pb-24 md:px-6 md:pb-6">
          <aside className="hidden md:block">{rail}</aside>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
        <div className="md:hidden">{bottomNav}</div>
      </div>
    </div>
  );
}

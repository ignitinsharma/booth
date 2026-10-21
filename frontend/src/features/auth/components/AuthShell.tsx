import { AuthHero } from "./AuthHero";

type Props = { children: React.ReactNode };

/** Split-screen auth frame: product hero on the left, form column on the right. The hero is hidden on phones. */
export function AuthShell({ children }: Props) {
  return (
    <main className="grid min-h-dvh bg-page lg:grid-cols-2">
      <AuthHero />
      <div className="flex min-h-dvh items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Temporary setup check. Replaced by a redirect to /dashboard in Phase 4 (see TODO.md).
export default function Home() {
  return (
    <main className="app-backdrop flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>BoothOps</CardTitle>
          <CardDescription>Next.js + Tailwind + shadcn setup is working.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button>Primary action</Button>
        </CardContent>
      </Card>
    </main>
  );
}

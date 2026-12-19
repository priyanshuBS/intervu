import type { Metadata } from "next";
import { requireUser } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await requireUser();
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <h1 className="text-3xl font-bold">
        {firstName ? `Hello, ${firstName}` : "Hello"}
      </h1>
      <p className="mt-2 text-muted-foreground">Signed in as {user.email}</p>
      <section className="mt-10 rounded-2xl border border-dashed p-8">
        <h2 className="text-lg font-semibold">No practice yet</h2>
        <p className="mt-2 max-w-prose text-muted-foreground">
          Your account is ready. Resume upload is being built next, and your interviews,
          resume checks and conversations will appear here.
        </p>
      </section>
    </>
  );
}

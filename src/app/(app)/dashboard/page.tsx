import type { Metadata } from "next";
import { requireUser } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await requireUser();
  // People who sign in by email have no name.
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <section className="rounded-3xl bg-blue p-7 text-white sm:p-12">
        <h1 className="display text-[clamp(2.75rem,8vw,6.5rem)] break-words">
          {firstName ? `Hello, ${firstName}.` : "Hello."}
        </h1>
        <p className="mt-6 text-lg break-all">Signed in as {user.email}</p>
      </section>
      <section className="mt-5 rounded-3xl bg-pink p-7 text-ink sm:p-12">
        <h2 className="display text-3xl">No practice yet</h2>
        <p className="mt-4 max-w-prose text-lg">
          Your account is ready. Resume upload is being built next. Your interviews,
          resume checks and conversations will appear here.
        </p>
      </section>
    </>
  );
}

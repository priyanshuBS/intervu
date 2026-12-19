import type { Metadata } from "next";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { requireUser } from "@/server/auth/current-user";
import { getDb } from "@/server/db";
import { countSessions } from "@/server/progress/service";
import { countResumes } from "@/server/resumes/repository";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser();
  const [resumes, sessions] = await Promise.all([
    countResumes(getDb(), user.id),
    countSessions(getDb(), user.id),
  ]);
  const contents = [
    { label: "Resumes", count: resumes },
    { label: "Interviews", count: sessions.interviews },
    { label: "Conversations", count: sessions.conversations },
    { label: "ATS checks", count: sessions.atsChecks },
    ...(sessions.pronunciation > 0
      ? [{ label: "Pronunciation", count: sessions.pronunciation }]
      : []),
  ];

  return (
    <>
      <h1 className="display text-5xl sm:text-6xl">Account</h1>
      <p className="mt-4 text-lg break-words">
        {user.name && <span className="font-bold">{user.name}, </span>}
        {user.email}
      </p>
      <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-y-2 border-foreground py-8 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
        {contents.map(({ label, count }) => (
          <div key={label} className="flex flex-col-reverse gap-1">
            <dt>{label}</dt>
            <dd className="display text-4xl">{count}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-10 rounded-3xl bg-tomato p-7 text-ink sm:p-12">
        <h2 className="display text-3xl sm:text-4xl">Delete your account</h2>
        <p className="mt-4 mb-8 max-w-prose text-lg">
          This removes your account and everything above at once: resume texts, answers,
          transcripts, scores and reports. It cannot be undone, and we cannot bring
          anything back. To remove only one session, open it and choose Delete.
        </p>
        <DeleteAccountForm />
      </section>
    </>
  );
}

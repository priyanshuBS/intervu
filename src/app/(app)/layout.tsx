import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/server/auth/current-user";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <>
      <header className="bg-ink text-white">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-3 sm:px-8">
          <Link href="/dashboard" aria-label="Intervu dashboard">
            <Wordmark />
          </Link>
          <nav
            aria-label="Main"
            className="mr-auto ml-6 flex gap-6 font-semibold sm:ml-10"
          >
            <Link
              href="/resumes"
              className="decoration-sun decoration-[3px] underline-offset-8 hover:underline"
            >
              Resumes
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle className="hover:bg-white/15 hover:text-white dark:hover:bg-white/15" />
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8">
        {children}
      </main>
    </>
  );
}

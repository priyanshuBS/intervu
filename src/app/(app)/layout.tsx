import { UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/server/auth/current-user";
import { getPronunciation } from "@/server/pronunciation";

const NAV = [
  { href: "/interviews", label: "Interviews" },
  { href: "/conversations", label: "Conversation" },
  { href: "/pronunciation", label: "Pronunciation" },
  { href: "/ats", label: "ATS check" },
  { href: "/resumes", label: "Resumes" },
  { href: "/progress", label: "Progress" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  const nav = NAV.filter(({ href }) => href !== "/pronunciation" || getPronunciation());

  return (
    <>
      <header className="bg-ink text-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-y-3 px-5 py-3 sm:px-8">
          <Link href="/dashboard" aria-label="Intervu dashboard">
            <Wordmark />
          </Link>
          <nav
            aria-label="Main"
            className="order-last flex w-full flex-wrap gap-x-5 gap-y-2 font-semibold sm:gap-x-6 sm:order-none sm:mr-auto sm:ml-10 sm:w-auto"
          >
            {nav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="decoration-sun decoration-[3px] underline-offset-8 hover:underline"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle className="hover:bg-white/15 hover:text-white dark:hover:bg-white/15" />
            <Link
              href="/account"
              aria-label="Your account"
              title="Your account"
              className="grid size-9 place-items-center rounded-lg hover:bg-white/15"
            >
              <UserRoundIcon className="size-4.5" aria-hidden />
            </Link>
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

import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";

const links = [
  { href: "/#try", label: "Try a question" },
  { href: "/#practice", label: "Practice" },
  { href: "/#feedback", label: "Feedback" },
  { href: "/#questions", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-blue text-white">
      <div className="mx-auto flex h-18 w-full max-w-7xl items-center gap-10 px-5 sm:px-8">
        <Link href="/" aria-label="Intervu home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden gap-7 font-semibold md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="decoration-sun decoration-[3px] underline-offset-8 hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="hover:bg-white/15 hover:text-white dark:hover:bg-white/15" />
          <LinkButton
            href="/sign-in"
            size="lg"
            className="h-10 bg-white px-4 font-bold text-ink hover:bg-sun"
          >
            Sign in
          </LinkButton>
        </div>
      </div>
    </header>
  );
}

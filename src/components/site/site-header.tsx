import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { LinkButton } from "@/components/link-button";
import { Wordmark } from "@/components/wordmark";

const links = [
  { href: "/#practice", label: "Practice" },
  { href: "/#feedback", label: "Feedback" },
  { href: "/#privacy", label: "Your data" },
  { href: "/#questions", label: "Questions" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-8 px-5 sm:px-8">
        <Link href="/" aria-label="Intervu home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden gap-6 text-sm md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <LinkButton href="/sign-in" size="lg" className="px-4">
            Sign in
          </LinkButton>
        </div>
      </div>
    </header>
  );
}

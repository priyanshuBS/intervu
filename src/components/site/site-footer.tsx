import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

const links = [
  { href: "/#practice", label: "Practice" },
  { href: "/#questions", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/sign-in", label: "Sign in" },
];

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-8">
        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-8 gap-y-3 text-lg font-semibold"
        >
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
        <Wordmark className="mt-16 text-[clamp(4rem,19vw,15.5rem)]" />
      </div>
    </footer>
  );
}

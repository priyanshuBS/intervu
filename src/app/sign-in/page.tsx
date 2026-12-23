import { CircleAlertIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmailSignInForm } from "@/components/email-sign-in-form";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Wordmark } from "@/components/wordmark";
import { signInErrorMessage } from "@/lib/sign-in-errors";
import { getCurrentUser } from "@/server/auth/current-user";
import { getEnv } from "@/server/env";

export const metadata: Metadata = { title: "Sign in" };

const bubbles = [
  { text: "Walk me through your resume.", style: "bg-white -rotate-2 rounded-bl-none" },
  { text: "Um, sure, so basically…", style: "bg-sun rotate-1 self-end rounded-br-none" },
  { text: "Take your time.", style: "bg-periwinkle -rotate-1 rounded-bl-none" },
];

const textLink = "font-semibold text-foreground underline underline-offset-4";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const errorMessage = signInErrorMessage((await searchParams).error);
  const { RESEND_API_KEY, EMAIL_FROM } = getEnv();
  const emailEnabled = Boolean(RESEND_API_KEY && EMAIL_FROM);

  return (
    <div className="grid grid-cols-1 flex-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <aside className="hidden flex-col justify-between bg-blue p-12 text-white lg:flex">
        <Link href="/" aria-label="Intervu home" className="w-fit">
          <Wordmark />
        </Link>
        <p className="display text-[clamp(4rem,8vw,8rem)]">Take a seat.</p>
        <div
          aria-hidden
          className="flex flex-col items-start gap-4 text-2xl font-bold text-ink"
        >
          {bubbles.map(({ text, style }) => (
            <p key={text} className={`rounded-3xl px-7 py-4 ${style}`}>
              {text}
            </p>
          ))}
        </div>
      </aside>
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <header className="-mx-5 -mt-5 flex items-center justify-between bg-blue px-5 py-4 text-white sm:-mx-10 sm:px-10 lg:m-0 lg:justify-end lg:bg-transparent lg:p-0 lg:text-foreground">
          <Link href="/" aria-label="Intervu home" className="lg:hidden">
            <Wordmark />
          </Link>
          <ThemeToggle className="max-lg:hover:bg-white/15 max-lg:hover:text-white" />
        </header>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="display text-5xl">Sign in</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            New here? This creates your account too.
          </p>
          {errorMessage && (
            <Alert variant="destructive" className="mt-6 py-3">
              <CircleAlertIcon />
              <AlertTitle>{errorMessage}</AlertTitle>
            </Alert>
          )}
          <div className="mt-8">
            <GoogleSignInButton />
          </div>
          {emailEnabled && (
            <>
              <div className="my-7 flex items-center gap-4 text-muted-foreground">
                <span aria-hidden className="h-px flex-1 bg-border" />
                or
                <span aria-hidden className="h-px flex-1 bg-border" />
              </div>
              <EmailSignInForm />
            </>
          )}
          <p className="mt-8 text-sm text-muted-foreground">
            By continuing, you agree to the{" "}
            <Link href="/terms" className={textLink}>
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className={textLink}>
              privacy policy
            </Link>
            .
          </p>
        </main>
      </div>
    </div>
  );
}

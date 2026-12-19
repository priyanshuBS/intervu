import { CircleAlertIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Wordmark } from "@/components/wordmark";
import { signInErrorMessage } from "@/lib/sign-in-errors";
import { getCurrentUser } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Sign in" };

const interviewQuestions = [
  "Tell me about yourself.",
  "Why are you leaving your job?",
  "What is your biggest weakness?",
  "Where do you see yourself in five years?",
  "Why should we hire you?",
];

const textLink = "underline underline-offset-4 hover:text-foreground";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const errorMessage = signInErrorMessage((await searchParams).error);

  return (
    <div className="grid flex-1 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Intervu home">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </header>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-16">
          <h1 className="text-3xl font-bold">Sign in to Intervu</h1>
          <p className="mt-3 text-muted-foreground">
            New here? Your account is created the first time you sign in.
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
          <p className="mt-6 text-sm text-muted-foreground">
            We receive only your name, email address and profile picture from Google. By
            continuing, you agree to the{" "}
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
      <aside className="hidden flex-col justify-center bg-ink px-14 text-ink-foreground lg:flex">
        <ul className="space-y-5 font-heading text-3xl font-semibold tracking-tight">
          {interviewQuestions.map((question, index) => (
            <li key={question} className={index === 2 ? "" : "text-ink-muted/70"}>
              {index === 2 ? (
                <span className="rounded-md bg-marker box-decoration-clone px-2 py-0.5 text-marker-foreground">
                  {question}
                </span>
              ) : (
                question
              )}
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-sm text-ink-muted">
          You know these are coming. Answer them here before you answer them there.
        </p>
      </aside>
    </div>
  );
}

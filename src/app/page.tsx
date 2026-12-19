import { CircleAlertIcon } from "lucide-react";
import { redirect } from "next/navigation";
import { AnnotatedAnswer } from "@/components/annotated-answer";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Wordmark } from "@/components/wordmark";
import { signInErrorMessage } from "@/lib/sign-in-errors";
import { getCurrentUser } from "@/server/auth/current-user";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const errorMessage = signInErrorMessage((await searchParams).error);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <Wordmark />
        <ThemeToggle />
      </header>
      <main className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <h1 className="text-4xl leading-tight font-bold sm:text-5xl sm:leading-[1.1]">
            Find the weak spots before the interviewer does.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            A private place to practise interviews and everyday conversation, with
            feedback that quotes what you actually said.
          </p>
          {errorMessage && (
            <Alert variant="destructive" className="mt-7 max-w-md py-3">
              <CircleAlertIcon />
              <AlertTitle>{errorMessage}</AlertTitle>
            </Alert>
          )}
          <div className="mt-8">
            <GoogleSignInButton />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Invite only. Use the Google account you were invited with.
          </p>
        </div>
        <AnnotatedAnswer />
      </main>
    </div>
  );
}

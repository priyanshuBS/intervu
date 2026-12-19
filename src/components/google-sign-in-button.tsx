"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function GoogleSignInButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pressing Back from Google restores this page as it was left, so re-enable the button.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function signIn() {
    setPending(true);
    setError(null);
    try {
      const { error: failure } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
        errorCallbackURL: "/",
      });
      // On success the browser is already leaving for Google, so stay in the pending state.
      if (!failure) return;
      setError(
        failure.status === 429
          ? "Too many attempts. Wait a minute, then try again."
          : "Could not start Google sign-in. Try again.",
      );
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <div className="space-y-3">
      <Button onClick={signIn} disabled={pending} className="h-11 px-5 text-base">
        {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {pending ? "Opening Google…" : "Continue with Google"}
      </Button>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}

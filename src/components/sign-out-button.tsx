"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");

  async function signOut() {
    setState("pending");
    try {
      const { error } = await authClient.signOut();
      if (!error) {
        router.replace("/");
        // Drop any private pages held in the client router cache.
        router.refresh();
        return;
      }
    } catch {
      // Network failure: handled the same way as an error response.
    }
    setState("failed");
  }

  return (
    <div className="flex items-center gap-2">
      <span role="alert" className="text-sm text-pink empty:hidden">
        {state === "failed" ? "Sign-out failed." : null}
      </span>
      <Button
        variant="ghost"
        size="lg"
        className="font-bold hover:bg-white/15 hover:text-white dark:hover:bg-white/15"
        onClick={signOut}
        disabled={state === "pending"}
      >
        {state === "failed" ? "Try again" : "Sign out"}
      </Button>
    </div>
  );
}

"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useActionState } from "react";
import { type ActionState, buildProfileAction } from "@/app/(app)/resumes/actions";
import { Button } from "@/components/ui/button";

export function BuildProfileButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState>(
    () => buildProfileAction(id),
    { error: null },
  );

  return (
    <form action={action}>
      <Button
        type="submit"
        size="xl"
        disabled={pending}
        className="bg-ink text-white hover:bg-ink/85"
      >
        {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {pending ? "Reading your resume…" : "Build the profile"}
      </Button>
      <p role="alert" className="mt-4 font-semibold empty:hidden">
        {state.error}
      </p>
    </form>
  );
}

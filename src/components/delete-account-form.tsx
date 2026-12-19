"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useActionState } from "react";
import { deleteAccountAction } from "@/app/(app)/account/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONFIRM_WORD } from "@/lib/account";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, { error: null });

  return (
    <form action={action}>
      <Label htmlFor="confirm" className="mb-3 text-lg font-bold">
        Type {CONFIRM_WORD} to confirm
      </Label>
      <div className="flex flex-wrap gap-3">
        <Input
          id="confirm"
          name="confirm"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="h-12 max-w-60 rounded-xl border-2 border-ink bg-white px-4 text-base text-ink focus-visible:border-ink focus-visible:ring-ink/40 md:text-base dark:bg-white"
        />
        <Button
          type="submit"
          size="xl"
          disabled={pending}
          className="bg-ink text-white hover:bg-ink/85"
        >
          {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          {pending ? "Deleting…" : "Delete my account"}
        </Button>
      </div>
      <p role="alert" className="mt-4 font-semibold empty:hidden">
        {state.error}
      </p>
    </form>
  );
}

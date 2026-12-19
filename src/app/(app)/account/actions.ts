"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CONFIRM_WORD } from "@/lib/account";
import { requireUser } from "@/server/auth/current-user";
import { deleteAccount } from "@/server/auth/delete-account";
import { getDb } from "@/server/db";

export type DeleteAccountState = { error: string | null };

export async function deleteAccountAction(
  _previous: DeleteAccountState,
  form: FormData,
): Promise<DeleteAccountState> {
  const user = await requireUser();
  if (String(form.get("confirm")).trim().toUpperCase() !== CONFIRM_WORD) {
    return { error: `Type ${CONFIRM_WORD} to confirm.` };
  }
  await deleteAccount(getDb(), user);

  // The session is already gone from the database. This removes what is left in the browser.
  const store = await cookies();
  for (const { name } of store.getAll()) {
    if (name.includes("better-auth")) {
      store.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__Secure-") });
    }
  }
  redirect("/");
}

import { eq } from "drizzle-orm";
import { user, verification } from "@/server/db/schema";
import type { Db } from "@/server/db/types";

/**
 * Removes the user and, through the foreign keys, everything that belongs to them. Usage
 * records stay without an owner, so that the daily limit of the app stays correct.
 */
export async function deleteAccount(
  db: Db,
  { id, email }: { id: string; email: string },
) {
  // Open sign-in codes are stored by email address and not by user.
  await db
    .delete(verification)
    .where(eq(verification.identifier, `sign-in-otp-${email}`));
  await db.delete(user).where(eq(user.id, id));
}

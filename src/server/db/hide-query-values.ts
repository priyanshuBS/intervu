/**
 * Drizzle puts the query's values in its error message, which would write resume text and
 * answers to the logs. Wrap every query that carries user content in this.
 */
export async function hideQueryValues<T>(query: PromiseLike<T>): Promise<T> {
  try {
    return await query;
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause && typeof cause === "object" && "code" in cause
        ? String(cause.code)
        : "unknown";
    throw new Error(`Database query failed (code: ${code})`);
  }
}

import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Any Postgres connection: Neon in the app, in-memory in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

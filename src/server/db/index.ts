import "server-only";
import { parseEnv } from "@neon/env";
import neonConfig from "../../../neon";
import { createDb } from "./client";

let database: ReturnType<typeof createDb> | undefined;

export function getDatabase() {
  if (!database) {
    const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
    database = createDb(postgres.databaseUrl);
  }

  return database;
}

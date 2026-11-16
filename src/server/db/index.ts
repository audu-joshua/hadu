import "server-only";
import { parseEnv } from "@neon/env";
import neonConfig from "../../../neon";
import { createDb, createTransactionalDb } from "./client";

let database: ReturnType<typeof createDb> | undefined;
let transactionalDatabase: ReturnType<typeof createTransactionalDb> | undefined;

export function getDatabase() {
  if (!database) {
    const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
    database = createDb(postgres.databaseUrl);
  }

  return database;
}

export function getTransactionalDatabase() {
  if (!transactionalDatabase) {
    const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
    transactionalDatabase = createTransactionalDb(postgres.databaseUrl);
  }

  return transactionalDatabase;
}

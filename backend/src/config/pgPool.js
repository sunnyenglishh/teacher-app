import pg from "pg";
import { ENV } from "./env.js";

const { Pool } = pg;
let pool = null;

export function getPgPool() {
  if (pool) return pool;
  if (!ENV.DATABASE_URL) return null;
  pool = new Pool({
    connectionString: ENV.DATABASE_URL,
    ssl: ENV.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
  });
  return pool;
}

export function isPgConfigured() {
  return Boolean(ENV.DATABASE_URL);
}

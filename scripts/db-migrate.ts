// Applies db/schema.sql to DATABASE_URL.
import { readFileSync } from "node:fs";
import { Client } from "pg";
(async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  await c.query(readFileSync("db/schema.sql", "utf8"));
  await c.end();
  console.log("Schema applied.");
})().catch((e) => { console.error(e); process.exit(1); });

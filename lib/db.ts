import { neon } from "@neondatabase/serverless";
import type { ScenarioInput } from "./config.ts";

export interface ScenarioRow {
  id: string;
  name: string;
  input: ScenarioInput;
  created_at: string | Date;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

// One idempotent table creation per server instance; no scenario data is cached.
let schemaReady: Promise<void> | null = null;

async function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }

  const sql = neon(url);
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS scenarios (
          id uuid PRIMARY KEY,
          name text NOT NULL,
          input jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;

  return sql;
}

export async function saveScenario(name: string, input: ScenarioInput): Promise<ScenarioRow> {
  const sql = await connect();
  const id = crypto.randomUUID();
  const rows = await sql`
    INSERT INTO scenarios (id, name, input)
    VALUES (${id}::uuid, ${name}, ${JSON.stringify(input)}::jsonb)
    RETURNING id, name, input, created_at
  `;
  return rows[0] as ScenarioRow;
}

export async function getScenario(id: string): Promise<ScenarioRow | null> {
  if (!UUID_PATTERN.test(id)) {
    return null;
  }
  const sql = await connect();
  const rows = await sql`
    SELECT id, name, input, created_at
    FROM scenarios
    WHERE id = ${id}::uuid
    LIMIT 1
  `;
  return (rows[0] as ScenarioRow | undefined) ?? null;
}

export async function listScenarios(): Promise<ScenarioRow[]> {
  const sql = await connect();
  // shortcut: only the newest 50 scenarios appear in pickers; add pagination if that limit is reached.
  const rows = await sql`
    SELECT id, name, input, created_at
    FROM scenarios
    ORDER BY created_at DESC
    LIMIT 50
  `;
  return rows as unknown as ScenarioRow[];
}

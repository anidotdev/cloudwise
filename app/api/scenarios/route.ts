import { isDatabaseConfigured, saveScenario } from "@/lib/db";
import { validateScenario } from "@/lib/validate";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = validateScenario(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return Response.json(
      { error: "Saving is not configured: set DATABASE_URL on the server." },
      { status: 503 },
    );
  }

  try {
    const row = await saveScenario(parsed.name, parsed.input);
    return Response.json(
      { id: row.id, name: row.name, created_at: row.created_at },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to save scenario:", error);
    return Response.json(
      { error: "Could not save the scenario. Check the database connection and try again." },
      { status: 500 },
    );
  }
}

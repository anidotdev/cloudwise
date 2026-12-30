import { connection } from "next/server";

export async function GET() {
  await connection(); // read env at request time, not at build time
  const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || "local";

  return Response.json({
    roll_no: process.env.ROLL_NO ?? "",
    problem: 2,
    commit,
  });
}

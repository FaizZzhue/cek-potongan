import { NextResponse } from "next/server";
import { isIllustrativeRulesAllowed, type EnvRecord } from "./config.js";

export interface HealthCheckDeps {
  queryDb(): Promise<void>;
  readonly env?: EnvRecord;
}

export async function handleHealthCheck(deps: HealthCheckDeps): Promise<Response> {
  const env = deps.env ?? process.env;
  try {
    await deps.queryDb();
    return NextResponse.json(
      { status: "ok", db: "ok", illustrativeMode: isIllustrativeRulesAllowed(env) },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "error", db: "unreachable" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}

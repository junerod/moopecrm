/**
 * GET/POST /api/v1/cron/devolve-a-ia-sem-resposta
 *
 * Conversa assumida pela equipe, com cliente esperando há 2 horas, volta
 * para a IA. Auth: Bearer INTERNAL_CRON_SECRET | INTERNAL_SECRET.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { devolverConversasSemRespostaHumana } from "@/lib/inbox/devolver-a-ia-sem-resposta-humana";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function handle(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }

  try {
    const result = await devolverConversasSemRespostaHumana(createAdminClient());
    return ok(result, { requestId });
  } catch (err) {
    logger.error("[devolve-a-ia-sem-resposta] failed", {
      error: err instanceof Error ? err.message : "erro",
      requestId,
    });
    return fail("internal_error", "Failed to return conversations to the assistant.", 500, {
      requestId,
    });
  }
}

export async function GET(req: NextRequest): Promise<Response> {
  return handle(req);
}

export async function POST(req: NextRequest): Promise<Response> {
  return handle(req);
}

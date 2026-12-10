/**
 * POST /api/v1/integrations/facejus/resgatar
 *
 * O servidor do escritório troca o código de uso único pelas chaves.
 * Sem cookie. O código é o segredo, vale 10 minutos e sai no primeiro uso.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { Redis } from "@upstash/redis";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const PREFIXO = "facejus:parear:";

const bodySchema = z.object({
  codigo: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

const pacoteSchema = z.object({
  url: z.string().url(),
  token: z.string().min(16),
  chave: z.string().min(16),
  segredo: z.string().min(16),
});

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("not_found", "Ligação não encontrada.", 404, { requestId });
  }

  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
  let bruto: unknown;
  try {
    bruto = await redis.getdel(`${PREFIXO}${body.codigo}`);
  } catch (err) {
    logger.warn("resgate da ligação falhou", {
      motivo: err instanceof Error ? err.message : "redis",
    });
    return fail("unavailable", "Não consegui concluir a ligação.", 503, { requestId });
  }
  if (bruto == null) return fail("not_found", "Ligação não encontrada.", 404, { requestId });

  let pacote: z.infer<typeof pacoteSchema>;
  try {
    pacote = pacoteSchema.parse(typeof bruto === "string" ? JSON.parse(bruto) : bruto);
  } catch {
    return fail("not_found", "Ligação não encontrada.", 404, { requestId });
  }
  return ok(pacote, { requestId });
}

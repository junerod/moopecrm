/**
 * GET /api/v1/ai/pulso — o assistente está sendo chamado?
 *
 * A rota irmã `/ai/runs` lista execuções. Esta responde a pergunta de antes:
 * houve mensagem e não houve turno. Organização vem da sessão, nunca do body.
 */
import type { NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { carregarPulso } from "@/lib/ai/carregar-pulso";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest): Promise<Response> {
  const authz = await requireRole("manager", { resource: "ai_pulso", modulo: "analise", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const org = authz.org;

  const pulso = await carregarPulso(createAdminClient(), org.orgId);
  return ok({
    estado: pulso.estado,
    titulo: pulso.titulo,
    detalhe: pulso.detalhe,
    oQueFazer: pulso.oQueFazer,
    ultimaAoVivo: pulso.ultimaAoVivo,
    ultimoTurno: pulso.ultimoTurno,
    semTurno: pulso.semTurno,
    historicoSemTurno: pulso.historicoSemTurno,
  });
}

/**
 * GET /api/v1/ai/pulso — o assistente está sendo chamado?
 *
 * A rota irmã `/ai/runs` lista execuções. Esta responde a pergunta de antes:
 * houve mensagem e não houve turno. Organização vem da sessão, nunca do body.
 */
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { carregarPulso } from "@/lib/ai/carregar-pulso";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest): Promise<Response> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) return fail("no_active_org", "nenhuma organização ativa", 400);
  if (ROLE_RANK[org.role] < ROLE_RANK.manager) {
    return fail("forbidden", "requer papel de gerente ou superior", 403);
  }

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

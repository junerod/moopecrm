/**
 * GET /api/v1/ai/feitos — o que aconteceu nesta conta, separado do que é IA.
 *
 * `/ai/runs` só lê `llm_calls`. Copiloto sem modelo, automação e leitura da
 * base ficavam de fora, e a tela parecia só uma contagem. Aqui não vai texto
 * de conversa.
 */
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { montarFeitos } from "@/lib/ai/feitos-da-conta";
import { PONTO_POR_ID } from "@/lib/ai/pontos/registro";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface AcaoGravada {
  type?: string;
}

interface RegraJunta {
  name?: string | null;
}

export async function GET(_req: NextRequest): Promise<Response> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) return fail("no_active_org", "nenhuma organização ativa", 400);
  if (ROLE_RANK[org.role] < ROLE_RANK.manager) {
    return fail("forbidden", "requer papel de gerente ou superior", 403);
  }

  const db = await createClient();
  const [sugestoes, automacoes, fontes, chamadas] = await Promise.all([
    db
      .from("ai_copilot_suggestions")
      .select("created_at, status, model")
      .eq("organization_id", org.orgId)
      .order("created_at", { ascending: false })
      .limit(400),
    db
      .from("automation_rule_runs")
      .select("id, created_at, status, actions_result, automation_rules(name)")
      .eq("organization_id", org.orgId)
      .order("created_at", { ascending: false })
      .limit(40),
    db
      .from("ai_knowledge_sources")
      .select("id, name, last_index_status, last_index_error, chunks_count, last_indexed_at")
      .eq("organization_id", org.orgId)
      .order("name", { ascending: true })
      .limit(40),
    db
      .from("llm_calls")
      .select("id, created_at, status, purpose")
      .eq("organization_id", org.orgId)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const erro = sugestoes.error ?? automacoes.error ?? fontes.error ?? chamadas.error;
  if (erro) return fail("query_failed", erro.message, 500);

  const feitos = montarFeitos({
    sugestoes: sugestoes.data ?? [],
    automacoes: (automacoes.data ?? []).map((linha) => {
      const regra = linha.automation_rules as RegraJunta | RegraJunta[] | null;
      const nome = Array.isArray(regra) ? regra[0]?.name : regra?.name;
      const acoes = Array.isArray(linha.actions_result)
        ? (linha.actions_result as AcaoGravada[]).map((a) => a.type ?? "").filter(Boolean)
        : [];
      return {
        id: linha.id,
        created_at: linha.created_at,
        status: linha.status,
        nome: nome ?? "Automação",
        acoes,
      };
    }),
    fontes: fontes.data ?? [],
    chamadas: (chamadas.data ?? []).map((linha) => ({
      id: linha.id,
      created_at: linha.created_at,
      status: linha.status,
      pontoRotulo: PONTO_POR_ID.get(linha.purpose)?.rotulo ?? linha.purpose,
    })),
  });

  return ok({ feitos });
}

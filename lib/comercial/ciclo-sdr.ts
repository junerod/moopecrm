/**
 * Ciclo SDR — comando opcional da organização.
 *
 * DESLIGADO (padrão): nada muda. `lead_state.next_action` continua proposta da
 * IA e só vira `demandas.proximo_passo` quando uma pessoa aprova.
 *
 * LIGADO: se o assistente reescreveu a proposta E a demanda aberta ainda não
 * tem próximo passo, a proposta entra no card. Passo que já existe não é
 * trocado. Não cria demanda, não troca o dono, não mexe em agenda, funil,
 * modo da IA nem em ganho/perda.
 */
import type { Queryable } from "@/lib/agent-engine/queue/queue";
import { logger } from "@/lib/logger";
import { resolveActiveLeadForContact, type LeadCandidate } from "@/lib/leads/active-lead";
import { buildLeadActivityRow } from "@/lib/leads/activity-emitter";

export const MOTIVO_CICLO_SDR =
  "O ciclo SDR gravou o próximo passo no card, porque o card ainda não tinha um.";

export type DemandaAbertaDoCiclo = {
  id: string;
  proximo_passo: string | null;
};

export type DecisaoDoCicloSdr =
  | {
      acao: "nada";
      motivo: "desligado" | "sem_reescrita" | "sem_proposta" | "sem_demanda" | "ambiguo" | "passo_ja_existe";
    }
  | { acao: "gravar"; demandaId: string; texto: string };

/** Ausente, falso ou qualquer valor que não seja `true` = desligado. */
export function cicloSdrLigado(settings: unknown): boolean {
  if (settings === null || typeof settings !== "object") return false;
  const ciclo = (settings as Record<string, unknown>).ciclo_sdr;
  if (ciclo === null || typeof ciclo !== "object") return false;
  return (ciclo as Record<string, unknown>).ligado === true;
}

export function decidirProjecaoDoCicloSdr(input: {
  ligado: boolean;
  propostaReescrita: boolean;
  proposta: string | null;
  demandasAbertas: DemandaAbertaDoCiclo[];
}): DecisaoDoCicloSdr {
  if (!input.ligado) return { acao: "nada", motivo: "desligado" };
  if (!input.propostaReescrita) return { acao: "nada", motivo: "sem_reescrita" };
  const texto = input.proposta?.trim() ?? "";
  if (!texto) return { acao: "nada", motivo: "sem_proposta" };
  if (input.demandasAbertas.length === 0) return { acao: "nada", motivo: "sem_demanda" };
  if (input.demandasAbertas.length > 1) return { acao: "nada", motivo: "ambiguo" };
  const demanda = input.demandasAbertas[0]!;
  if ((demanda.proximo_passo ?? "").trim() !== "") {
    return { acao: "nada", motivo: "passo_ja_existe" };
  }
  return { acao: "gravar", demandaId: demanda.id, texto };
}

/**
 * Depois que `applyLeadStateUpdate` gravou a proposta. Falha aqui NÃO desfaz
 * o estado do lead: o turno segue e a proposta continua esperando aprovação.
 * Devolve o estado com a proposta limpa só quando o card recebeu o passo.
 */
export async function projetarCicloSdrSeLigado<T extends { next_action: string | null }>(
  db: Queryable,
  input: {
    tenantId: string;
    contactId: string;
    propostaReescrita: boolean;
    proposta: string | null;
    jobId?: string | null;
    state: T;
  },
): Promise<T> {
  try {
    if (!input.propostaReescrita) return input.state;

    const { rows: orgRows } = await db.query<{ settings: unknown }>(
      "select settings from organizations where id = $1",
      [input.tenantId],
    );
    const ligado = cicloSdrLigado(orgRows[0]?.settings ?? null);
    if (!ligado) return input.state;

    const { rows: demandas } = await db.query<DemandaAbertaDoCiclo>(
      `select id, proximo_passo
         from demandas
        where organization_id = $1
          and contact_id = $2
          and fechada_em is null`,
      [input.tenantId, input.contactId],
    );

    const decisao = decidirProjecaoDoCicloSdr({
      ligado: true,
      propostaReescrita: true,
      proposta: input.proposta,
      demandasAbertas: demandas,
    });
    if (decisao.acao !== "gravar") return input.state;

    // A cláusula do passo vazio é a corrida: se uma pessoa gravou o passo
    // entre a leitura e esta escrita, zero linhas mudam e a proposta fica.
    const { rows: gravadas } = await db.query<{ id: string }>(
      `update demandas
          set proximo_passo = $3,
              updated_at = now()
        where id = $1
          and organization_id = $2
          and fechada_em is null
          and (proximo_passo is null or btrim(proximo_passo) = '')
        returning id`,
      [decisao.demandaId, input.tenantId, decisao.texto],
    );
    if (gravadas.length === 0) return input.state;

    const { rows: estadoLimpo } = await db.query<T>(
      `update lead_state
          set next_action = null,
              next_action_seq = next_action_seq + 1,
              updated_at = now()
        where organization_id = $1
          and contact_id = $2
        returning *`,
      [input.tenantId, input.contactId],
    );

    await emitirAtividadeDoCiclo(db, {
      tenantId: input.tenantId,
      contactId: input.contactId,
      jobId: input.jobId ?? null,
      demandaId: decisao.demandaId,
    });

    return estadoLimpo[0] ?? { ...input.state, next_action: null };
  } catch (err) {
    logger.warn("ciclo SDR não projetou o próximo passo — proposta mantida", {
      organization_id: input.tenantId,
      contact_id: input.contactId,
      erro: err instanceof Error ? err.message : "erro",
    });
    return input.state;
  }
}

async function emitirAtividadeDoCiclo(
  db: Queryable,
  input: { tenantId: string; contactId: string; jobId: string | null; demandaId: string },
): Promise<void> {
  const { rows } = await db.query<LeadCandidate>(
    `select l.id, l.organization_id, l.pipeline_id, l.status,
            l.last_activity_at, l.created_at
       from crm_leads l
      where l.organization_id = $1 and l.contact_id = $2`,
    [input.tenantId, input.contactId],
  );
  const { rows: defaults } = await db.query<{ id: string }>(
    `select id from crm_pipelines
      where organization_id = $1 and is_default = true and is_archived = false
      limit 1`,
    [input.tenantId],
  );
  const alvo = resolveActiveLeadForContact(rows, { defaultPipelineId: defaults[0]?.id ?? null });
  if (!alvo.routed) {
    await db.query(
      `insert into event_log (organization_id, event_type, entity_kind, entity_id, payload, metadata)
       values ($1, 'agent.activity_unrouted', 'contact', $2, $3, $4)`,
      [
        input.tenantId,
        input.contactId,
        JSON.stringify({
          reason: alvo.reason,
          candidate_lead_ids: alvo.candidateIds,
          activity_type: "proximo_passo_do_ciclo_sdr",
        }),
        JSON.stringify({ source_module: "ciclo_sdr", source_id: input.jobId }),
      ],
    );
    return;
  }

  const row = buildLeadActivityRow({
    organizationId: input.tenantId,
    leadId: alvo.leadId,
    contactId: input.contactId,
    type: "proximo_passo_do_ciclo_sdr",
    sourceModule: "ciclo_sdr",
    sourceId: input.jobId,
    actor: { type: "webhook_source", id: "ciclo_sdr" },
    reason: MOTIVO_CICLO_SDR,
    payload: { demanda_id: input.demandaId },
  });

  await db.query(
    `insert into crm_lead_activities
       (organization_id, lead_id, contact_id, type, source_module, source_id,
        actor_kind, actor_agent_id, performed_by_user_id, reason, evidence, payload)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      row.organization_id,
      row.lead_id,
      row.contact_id,
      row.type,
      row.source_module,
      row.source_id,
      row.actor_kind,
      row.actor_agent_id,
      row.performed_by_user_id,
      row.reason,
      row.evidence ? JSON.stringify(row.evidence) : null,
      JSON.stringify(row.payload),
    ],
  );
}

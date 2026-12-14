/**
 * Follow-up flow engine — worker tick (Task 4.1). Orchestrates DB access
 * around the pure decisions in `node-handlers.ts`: claim due enrollments,
 * load the pinned graph + lead facts, run `processNode`, persist the result.
 *
 * `AdminClient` is a narrow interface (not `SupabaseClient` directly) so this
 * file is testable against the bare-Postgres harness used by
 * `tests/invariants/**` (no PostgREST there — see `pg-admin-client.ts` for
 * the pg-backed adapter used by the DB test) as well as production, where
 * `createSupabaseAdminClient` below adapts the real service-role client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { textoDoItemParaEnvio } from "@/lib/catalogo/store";
import { logger } from "@/lib/logger";
import { gravarAvisoDePessoa, type PedidoDePessoa } from "@/lib/followup/aviso-de-pessoa";

import { flowGraphSchema, type FlowGraph, type FlowNode, type FonteDeConsulta } from "./graph-schema";
import {
  ACTION_RECHECK_MS,
  BACKOFF_MS,
  processNode,
  resolveWaitPhase,
  type EnrollmentEventRef,
  type EnrollmentOutcome,
  type EnrollmentRow,
  type EnrollmentStatus,
  type LeadFacts,
  type NodeResult,
} from "./node-handlers";
import { executarConsultaDoBot, type ResultadoDaConsulta } from "./consulta-gestao";
import { estaDentroDoHorario } from "./horario";
import { coletarEsperasAdaptativas, type EsperaAdaptativa, type TimingPlan } from "./timing-plan";
import {
  empresaTemAssistentePublicadoNoCliente,
  menuDoBotDeveCalar,
} from "./menu-automatico";

const MAX_STEPS = 30;
const CLAIM_LEASE_SECONDS = 120;
const DEFAULT_CLAIM_LIMIT = 20;
const MAX_ERROR_LEN = 300;

export interface EnrollmentPatch {
  status?: EnrollmentStatus;
  current_node_id?: string;
  next_eval_at?: string | null;
  claimed_until?: string | null;
  attempts?: number;
  last_error?: string | null;
  steps_taken?: number;
  outcome?: EnrollmentOutcome | null;
  cancel_reason?: string | null;
  completed_at?: string | null;
  updated_at?: string;
  /** Plano de tempo decidido no acionamento (migration 0144) — escrito uma vez, pela ponte. */
  timing_plan?: TimingPlan;
}

export interface FollowupJobRequest {
  organization_id: string;
  contact_id: string;
  payload: {
    followup_enrollment_id: string;
    node_id: string;
    purpose: "send_message" | "classify" | "plan_timing";
    /** action (mode 'ai_message') — Task 5.1: repassado ao turno pra virar o bloco de orientação. */
    prompt_hint?: string;
    /** action (mode 'template') — envio determinístico, sem LLM. */
    template_id?: string;
    mode?: "template";
    /** Menu/FAQ/humano: corpo fixo, sem LLM. */
    fixed_body?: string;
    /** ai_classify — Task 5.1: classes possíveis + dica opcional pro classificador. */
    classes?: string[];
    hint?: string;
    /** trigger (purpose 'plan_timing'): TODAS as esperas adaptativas do fluxo, com o
     *  intervalo e a orientação de cada uma. O planejador precisa ver a sequência
     *  inteira — decidir bem a 1ª espera e mal a 3ª não é um plano. */
    waits?: EsperaAdaptativa[];
  };
}

/** DB surface the engine needs — see file header for why this isn't `SupabaseClient` directly. */
export interface AdminClient {
  claimDueEnrollments(limit: number, leaseSeconds: number): Promise<EnrollmentRow[]>;
  loadFlowGraph(orgId: string, versionId: string): Promise<FlowGraph | null>;
  loadLeadFacts(orgId: string, contactId: string): Promise<{ lead_stage: string | null; tags: string[] }>;
  loadEnrollmentEvents(enrollmentId: string): Promise<EnrollmentEventRef[]>;
  /** Última inbound do contato — menu/FAQ. Ausente nos fakes de teste. */
  loadLastInboundText?(orgId: string, contactId: string): Promise<string | null>;
  /** `trigger_config` do agente publicado — nó Horário. Ausente = falha aberta. */
  loadPublishedAgentHours?(orgId: string): Promise<unknown>;
  /**
   * Nó Consultar gestão. Ausente (harness sem Moope) = o bloco segue por
   * «Não encontrou», em vez de inventar texto.
   */
  consultarGestao?(
    orgId: string,
    contactId: string,
    fonte: FonteDeConsulta,
    texto?: string | null,
  ): Promise<ResultadoDaConsulta>;
  /**
   * Ação «item do catálogo». Ausente, módulo desligado ou item inativo = null.
   * O motor não inventa preço.
   */
  textoDoItemDeCatalogo?(orgId: string, itemId: string): Promise<string | null>;
  /** Nó Humano: pede pessoa (inbox + force_human). O segundo argumento é quem recebe. */
  requestBotHandoff?(enrollment: EnrollmentRow, pedido?: PedidoDePessoa): Promise<void>;
  /** Nó Assistente: a próxima mensagem desta conversa cai neste agente publicado. */
  fixarAssistente?(orgId: string, conversationId: string, agentId: string): Promise<void>;
  /** Inserts the step's audit event; `inserted:false` means idempotency_key already existed (23505 replay). */
  insertEnrollmentEvent(event: {
    organization_id: string;
    enrollment_id: string;
    node_id: string;
    event_type: string;
    payload: Record<string, unknown>;
    idempotency_key: string;
  }): Promise<{ inserted: boolean }>;
  updateEnrollment(id: string, orgId: string, patch: EnrollmentPatch): Promise<void>;
  loadFlowPointerName(orgId: string, pointerId: string): Promise<string | null>;
  /**
   * Menu de primeira mensagem (purpose=bot) com assistente já publicado na
   * empresa: o tick encerra sem mandar o texto. Ausente nos fakes de teste.
   */
  botDeveFicarQuieto?(orgId: string, pointerId: string): Promise<boolean>;
  insertDeadInboxItem(item: { organization_id: string; title: string; body: string; ref_id: string }): Promise<void>;
}

export interface TickDeps {
  db: AdminClient;
  clock: () => Date;
  enqueueJob: (job: FollowupJobRequest) => Promise<void>;
}

export interface TickSummary {
  /**
   * Distingue "o claim falhou" de "nada vencido" — os dois produzem
   * `claimed: 0`, e sem esta marca o segundo esconde o primeiro para sempre.
   */
  claim_falhou?: boolean;
  claimed: number;
  advanced: number;
  scheduled: number;
  failed: number;
  dead: number;
}

function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  // last_error nunca carrega PII — mensagens são strings de código controladas
  // pelo próprio engine; o truncamento é só cinto de segurança contra erro
  // inesperado de driver/DB verboso.
  return raw.slice(0, MAX_ERROR_LEN);
}

function eventTypeFor(result: NodeResult): string {
  switch (result.kind) {
    case "advance":
      // O trigger desistiu de esperar o plano de tempo. Evento PRÓPRIO porque a
      // consequência é visível pro operador (as esperas do fluxo saem no máximo);
      // enterrá-lo como mais um `node_advanced` esconderia o motivo.
      return result.reason === "plan_timeout" ? "timing_plan_desistido" : "node_advanced";
    case "wait":
      return "wait_started";
    case "enqueue_turn":
      return result.purpose === "classify" ? "classify_enqueued" : "turn_enqueued";
    case "recheck":
      return "action_recheck";
    case "complete":
      return "flow_completed";
    case "await_reply":
      return "await_reply";
    // `dead`/`fail` never reach the event-insert (handled at the top of applyResult) — cases
    // present only for switch exhaustiveness, mirroring how `fail` is already listed here.
    case "dead":
      return "flow_dead";
    case "fail":
      return "node_failed";
  }
}

function eventPayload(result: NodeResult): Record<string, unknown> {
  switch (result.kind) {
    case "advance":
      return {
        next_node_id: result.next_node_id,
        ...(result.reason !== undefined ? { reason: result.reason } : {}),
      };
    case "wait":
    case "recheck":
    case "await_reply":
      return { next_eval_at: result.next_eval_at.toISOString() };
    case "enqueue_turn":
      return { purpose: result.purpose, wake_status: result.wake_status };
    case "complete":
      return { outcome: result.outcome, cancel_reason: result.cancel_reason ?? null };
    case "dead":
      return { reason: result.reason };
    case "fail":
      return { error: result.error };
  }
}

/**
 * Campos extras do payload do job por tipo de nó (Task 5.1) — o turno do
 * agent-engine precisa da orientação do PRÓPRIO nó pinado (prompt_hint da
 * action, classes/hint do ai_classify, guidance do wait smart) pra saber o que
 * fazer; sem isso o job só teria os 3 campos genéricos (enrollment/node/purpose).
 */
export function turnPayloadExtras(node: FlowNode, smartWaits: EsperaAdaptativa[]): Partial<FollowupJobRequest["payload"]> {
  if (node.type === "action" && node.config.mode === "ai_message") {
    return { prompt_hint: node.config.prompt_hint };
  }
  if (node.type === "action" && node.config.mode === "template") {
    return { template_id: node.config.template_id, mode: "template" };
  }
  if (node.type === "ai_classify") {
    return { classes: node.config.classes, ...(node.config.hint !== undefined ? { hint: node.config.hint } : {}) };
  }
  if (node.type === "trigger") {
    // As esperas vêm do GRAFO PINADO, não do nó — o trigger não as conhece, e é
    // o grafo que manda (o payload do modelo nunca decide o intervalo).
    return { waits: smartWaits };
  }
  return {};
}

async function markDead(
  db: AdminClient,
  clock: () => Date,
  enrollment: EnrollmentRow,
  reason: string,
  attempts?: number,
): Promise<void> {
  const sanitized = errorMessage(reason);

  // Ordem deliberada: inbox ANTES do status='dead'. Se cair no meio (crash /
  // DB soluço entre as duas escritas), o enrollment continua com status
  // active/waiting_reply — ainda claimable — então um tick futuro re-executa
  // markDead do zero. Pior caso é um item de inbox duplicado (visível, o
  // usuário só vê o aviso 2x); a ordem inversa arriscaria o pior caso real:
  // status='dead' gravado e o aviso NUNCA sair — enrollment morto em
  // silêncio. Duplicata visível > perda silenciosa.
  const flowName = (await db.loadFlowPointerName(enrollment.organization_id, enrollment.pointer_id)) ?? enrollment.pointer_id;
  await db.insertDeadInboxItem({
    organization_id: enrollment.organization_id,
    title: "Um fluxo de follow-up parou de tentar",
    body: `O fluxo "${flowName}" (enrollment ${enrollment.id}) foi marcado como "dead": ${sanitized}`,
    ref_id: enrollment.id,
  });

  await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
    ...(attempts !== undefined ? { attempts } : {}),
    status: "dead",
    cancel_reason: sanitized,
    last_error: sanitized,
    next_eval_at: null,
    claimed_until: null,
    completed_at: clock().toISOString(),
    updated_at: clock().toISOString(),
  });
}

async function applyHandlerFailure(
  deps: Pick<TickDeps, "db" | "clock">,
  enrollment: EnrollmentRow,
  rawError: string,
  summary: TickSummary,
): Promise<void> {
  const { db, clock } = deps;
  summary.failed++;

  const attempts = enrollment.attempts + 1;
  if (attempts > enrollment.max_attempts) {
    await markDead(db, clock, enrollment, rawError, attempts);
    summary.dead++;
    return;
  }

  const backoffMs = BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)]!;
  await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
    attempts,
    last_error: errorMessage(rawError),
    next_eval_at: new Date(clock().getTime() + backoffMs).toISOString(),
    claimed_until: null,
    updated_at: clock().toISOString(),
  });
}

function tallyOutcome(result: NodeResult, summary: TickSummary): void {
  if (result.kind === "advance" || result.kind === "complete") {
    summary.advanced++;
  } else if (
    result.kind === "wait" ||
    result.kind === "enqueue_turn" ||
    result.kind === "recheck" ||
    result.kind === "await_reply"
  ) {
    summary.scheduled++;
  }
}

async function applyResult(
  deps: TickDeps,
  enrollment: EnrollmentRow,
  node: FlowNode,
  result: NodeResult,
  summary: TickSummary,
  smartWaits: EsperaAdaptativa[] = [],
): Promise<void> {
  const { db, clock, enqueueJob } = deps;

  if (result.kind === "fail") {
    await applyHandlerFailure(deps, enrollment, result.error, summary);
    return;
  }

  if (result.kind === "dead") {
    // Action dead-man: turn never completed after MAX_ACTION_RECHECKS. Reuse the shared
    // markDead path (status='dead' + agent_inbox_items kind 'followup_dead') — same as
    // max_steps/exhausted-backoff — so the operator sees exactly one dead-letter notice.
    await markDead(db, clock, enrollment, result.reason);
    summary.dead++;
    return;
  }

  const idemKey = `${node.id}:${enrollment.steps_taken}`;
  const { inserted } = await db.insertEnrollmentEvent({
    organization_id: enrollment.organization_id,
    enrollment_id: enrollment.id,
    node_id: node.id,
    event_type: eventTypeFor(result),
    payload: eventPayload(result),
    idempotency_key: idemKey,
  });
  const isReplay = !inserted;

  const patch: EnrollmentPatch = {
    steps_taken: enrollment.steps_taken + 1,
    claimed_until: null,
    updated_at: clock().toISOString(),
  };

  switch (result.kind) {
    case "advance":
      patch.current_node_id = result.next_node_id;
      patch.status = "active";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "wait":
    case "recheck":
      // recheck = action turn in flight: stay on the node, stay active, look again after the
      // recheck delay. No enqueueJob (the whole point) — the in-flight turn owns the send.
      patch.current_node_id = enrollment.current_node_id;
      patch.status = "active";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "await_reply":
      patch.current_node_id = enrollment.current_node_id;
      patch.status = "waiting_reply";
      patch.next_eval_at = result.next_eval_at.toISOString();
      break;
    case "enqueue_turn": {
      patch.current_node_id = enrollment.current_node_id;
      patch.status = result.wake_status;
      // node.type narrado (union discriminada de FlowNode) — sem cast: dentro
      // do `if`, node.config já é o config do ai_classify de verdade.
      const graceMs =
        result.purpose === "classify" && node.type === "ai_classify"
          ? node.config.grace_timeout_ms
          : ACTION_RECHECK_MS;
      patch.next_eval_at = new Date(clock().getTime() + graceMs).toISOString();
      if (!isReplay) {
        // At-most-once: o job só é disparado na aplicação FRESCA do resultado —
        // um replay (23505) nunca reenfileira turno (doutrina de envio). Se
        // enqueueJob falhar aqui (rede/fila fora do ar), o evento JÁ foi
        // commitado — updateEnrollment abaixo não roda nesta tentativa, então
        // o enrollment continua claimable e o tick seguinte reprocessa o
        // MESMO passo: o insert do evento bate 23505 (replay), enqueueJob é
        // pulado de novo (nunca reenvia) e o enrollment converge pro
        // next_eval_at normal (5min ação / grace do classify). Efeito líquido
        // de uma falha transitória no enqueue: atraso limitado ao próximo
        // recheck, nunca um envio duplicado — self-healing, sem retry
        // agressivo de envio.
        await enqueueJob({
          organization_id: enrollment.organization_id,
          contact_id: enrollment.contact_id,
          payload: {
            followup_enrollment_id: enrollment.id,
            node_id: node.id,
            purpose: result.purpose,
            ...turnPayloadExtras(node, smartWaits),
            ...(result.fixed_body
              ? { fixed_body: result.fixed_body, mode: "template" as const }
              : {}),
          },
        });
      }
      break;
    }
    case "complete":
      patch.current_node_id = enrollment.current_node_id;
      patch.status = "completed";
      patch.next_eval_at = null;
      patch.completed_at = clock().toISOString();
      patch.outcome = result.outcome;
      if (result.cancel_reason) patch.cancel_reason = result.cancel_reason;
      break;
  }

  await db.updateEnrollment(enrollment.id, enrollment.organization_id, patch);

  if (
    result.kind === "complete" &&
    result.cancel_reason === "bot_humano" &&
    db.requestBotHandoff &&
    !isReplay
  ) {
    await db.requestBotHandoff(
      enrollment,
      node.type === "humano"
        ? { userId: node.config.notify_user_id, note: node.config.team_note }
        : undefined,
    );
  }

  if (
    result.kind === "complete" &&
    result.cancel_reason === "released_to_assistant" &&
    node.type === "assistente" &&
    node.config.agent_id &&
    enrollment.conversation_id &&
    db.fixarAssistente &&
    !isReplay
  ) {
    try {
      await db.fixarAssistente(
        enrollment.organization_id,
        enrollment.conversation_id,
        node.config.agent_id,
      );
    } catch (err) {
      logger.warn("não fixei o assistente do bot; a conversa segue com o do número", {
        organization_id: enrollment.organization_id,
        err: err instanceof Error ? err.name : "unknown",
      });
    }
  }

  if (!isReplay) tallyOutcome(result, summary);
}

async function processEnrollment(deps: TickDeps, enrollment: EnrollmentRow, summary: TickSummary): Promise<void> {
  const { db, clock } = deps;

  if (
    enrollment.status !== "paused_handoff" &&
    db.botDeveFicarQuieto &&
    (await db.botDeveFicarQuieto(enrollment.organization_id, enrollment.pointer_id))
  ) {
    await db.updateEnrollment(enrollment.id, enrollment.organization_id, {
      status: "completed",
      cancel_reason: "assistente_publicado",
      next_eval_at: null,
      claimed_until: null,
      completed_at: clock().toISOString(),
      updated_at: clock().toISOString(),
    });
    return;
  }

  if (enrollment.steps_taken > MAX_STEPS) {
    await markDead(db, clock, enrollment, "max_steps");
    summary.dead++;
    return;
  }

  const graph = await db.loadFlowGraph(enrollment.organization_id, enrollment.version_id);
  if (!graph) throw new Error("flow_version_not_found");

  const node = graph.nodes.find((n) => n.id === enrollment.current_node_id);
  if (!node) throw new Error("node_not_found");

  const leadRow = await db.loadLeadFacts(enrollment.organization_id, enrollment.contact_id);
  const lead: LeadFacts = {
    lead_stage: leadRow.lead_stage,
    tags: leadRow.tags,
    steps_taken: enrollment.steps_taken,
    last_outcome: null, // onda 5: ai_classify ainda não persiste resultado pra condicionar
  };

  let waitElapsed: boolean | undefined;
  let wokeEarly: boolean | undefined;
  let actionEnqueued: boolean | undefined;
  let actionRecheckCount: number | undefined;
  let planEnqueued: boolean | undefined;
  let planRecheckCount: number | undefined;

  // Acionamento: as esperas adaptativas do fluxo. Só o trigger precisa delas (é
  // ele quem manda planejar), e só quando ainda não há plano — fluxo v1 e
  // enrollment já planejado não pagam nem a coleta nem a leitura de eventos.
  const smartWaits = node.type === "trigger" ? coletarEsperasAdaptativas(graph.nodes) : [];
  const vaiPlanejar = smartWaits.length > 0 && (enrollment.timing_plan ?? null) === null;

  if (vaiPlanejar) {
    const events = await db.loadEnrollmentEvents(enrollment.id);
    // Mesmo guard de ocupação do action: "um turno para ESTA estadia no nó já
    // foi enfileirado?" — sem ele, cada recheck geraria um 2º job de plano.
    planEnqueued = resolveWaitPhase(events, node.id, enrollment.steps_taken);
    planRecheckCount = events.filter((e) => e.node_id === node.id).length;
  }

  let lastInboundText: string | undefined;
  let dentroDoHorario: boolean | undefined;
  let menuRetryCount: number | undefined;
  let actionSent: boolean | undefined;

  const precisaEventosDoBot =
    node.type === "menu" ||
    node.type === "faq" ||
    node.type === "humano" ||
    node.type === "consulta";

  if (node.type === "wait" || node.type === "ai_classify" || node.type === "action" || precisaEventosDoBot) {
    const events = await db.loadEnrollmentEvents(enrollment.id);
    // Same prior-step-event check for all three: "did we already act on this node at this
    // occupancy?" — resolveWaitPhase looks for `${node}:${steps_taken - 1}`. For `action`
    // this is the occupancy guard that makes the send enqueue EXACTLY ONCE (a recheck sees
    // the prior `turn_enqueued` event and skips re-enqueuing).
    waitElapsed = resolveWaitPhase(events, node.id, enrollment.steps_taken);
    const wakeKey = `${node.id}:${enrollment.steps_taken}:wake`;
    if (node.type === "ai_classify" || node.type === "menu" || node.type === "faq") {
      // Marker próprio de reactivity (Task 5.2, lib/followup/reactivity.ts) —
      // `${node.id}:${steps_taken}:wake`, distinto do idempotency_key de passo
      // (`${node.id}:${steps_taken - 1}`) que waitElapsed checa. Existe ⇒ um
      // inbound chegou nesta ocupação do nó; desempata contra o "no_reply" do
      // fix da Task 5.1 (ambos re-entram via a MESMA waitElapsed=true).
      wokeEarly = events.some((e) => e.node_id === node.id && e.idempotency_key === wakeKey);
    }
    if (node.type === "action") {
      actionEnqueued = waitElapsed;
      // Dead-man counter: events on THIS action node (action never enters waiting_reply, so
      // reactivity never writes a `:wake` marker for it — this counts turn_enqueued + recheck).
      actionRecheckCount = events.filter((e) => e.node_id === node.id).length;
    }
    if (precisaEventosDoBot) {
      const doNo = events.filter((e) => e.node_id === node.id);
      const last = doNo[doNo.length - 1];
      actionEnqueued = last?.event_type === "turn_enqueued";
      const sentCount = doNo.filter((e) => e.event_type === "action_sent").length;
      actionSent = sentCount > 0;
      menuRetryCount = sentCount;
    }
  }

  if ((node.type === "menu" || node.type === "faq") && db.loadLastInboundText) {
    lastInboundText = (await db.loadLastInboundText(enrollment.organization_id, enrollment.contact_id)) ?? "";
  }

  if (node.type === "horario") {
    const cfg = db.loadPublishedAgentHours
      ? await db.loadPublishedAgentHours(enrollment.organization_id)
      : null;
    dentroDoHorario = estaDentroDoHorario(cfg, clock());
  }

  let catalogoTexto: string | undefined;
  if (
    node.type === "action" &&
    node.config.mode === "catalogo" &&
    !actionEnqueued &&
    db.textoDoItemDeCatalogo
  ) {
    try {
      catalogoTexto =
        (await db.textoDoItemDeCatalogo(enrollment.organization_id, node.config.item_id)) ?? undefined;
    } catch (err) {
      logger.warn("item do catálogo não entrou no envio", {
        organization_id: enrollment.organization_id,
        err: err instanceof Error ? err.name : "unknown",
      });
      catalogoTexto = undefined;
    }
  }

  let consulta: ResultadoDaConsulta | undefined;
  if (node.type === "consulta" && !actionSent && !actionEnqueued) {
    if (!db.consultarGestao) {
      consulta = { achou: false, texto: "" };
    } else {
      try {
        const textoDaPessoa =
          node.config.fonte === "disponibilidade" && db.loadLastInboundText
            ? await db.loadLastInboundText(enrollment.organization_id, enrollment.contact_id)
            : null;
        consulta = await db.consultarGestao(
          enrollment.organization_id,
          enrollment.contact_id,
          node.config.fonte,
          textoDaPessoa,
        );
      } catch (err) {
        logger.warn("consulta da gestão falhou; o bot segue por não encontrou", {
          organization_id: enrollment.organization_id,
          fonte: node.config.fonte,
          err: err instanceof Error ? err.name : "unknown",
        });
        consulta = { achou: false, texto: "" };
      }
    }
  }

  const result = processNode({
    node,
    edges: graph.edges,
    enrollment,
    lead,
    clock,
    waitElapsed,
    wokeEarly,
    actionEnqueued,
    actionRecheckCount,
    smartWaits,
    planEnqueued,
    planRecheckCount,
    lastInboundText,
    dentroDoHorario,
    menuRetryCount,
    actionSent,
    consulta,
    catalogoTexto,
  });
  await applyResult(deps, enrollment, node, result, summary, smartWaits);
}

export async function runFollowupTick(deps: TickDeps, opts?: { limit?: number }): Promise<TickSummary> {
  const summary: TickSummary = { claimed: 0, advanced: 0, scheduled: 0, failed: 0, dead: 0 };

  let claimed: EnrollmentRow[];
  try {
    claimed = await deps.db.claimDueEnrollments(opts?.limit ?? DEFAULT_CLAIM_LIMIT, CLAIM_LEASE_SECONDS);
  } catch (err) {
    // Claim falhando é infra (DB fora do ar) — o tick seguinte tenta de novo, e
    // NUNCA lança: derrubar o worker por isso pararia todos os follow-ups.
    //
    // Mas silenciar é o defeito: `claimed: 0` aqui é indistinguível de "nada
    // vencido", que é o estado normal. Se o claim falhar SEMPRE, o follow-up
    // morre inteiro e o sintoma é a ausência de sintoma — ninguém descobre.
    // A doutrina já tem a regra escrita para o audit (`CLAUDE.md`: falha de
    // write gera alerta, não bloqueia); aqui ela vale igual.
    logger.error("followup: claim falhou — tick sem enrollments, NAO e 'nada vencido'", {
      erro: err instanceof Error ? err.message : String(err),
    });
    summary.claim_falhou = true;
    return summary;
  }
  summary.claimed = claimed.length;

  for (const enrollment of claimed) {
    try {
      await processEnrollment(deps, enrollment, summary);
    } catch (err) {
      try {
        // Nunca deixa uma falha de UM enrollment derrubar o tick inteiro.
        await applyHandlerFailure(deps, enrollment, errorMessage(err), summary);
      } catch {
        // Até a escrita de falha falhou (DB fora do ar no meio do tick) — o
        // enrollment fica com o claim até o lease expirar e um tick futuro
        // tenta de novo; nunca deixa isso derrubar os OUTROS enrollments do lote.
      }
    }
  }

  return summary;
}

/** Production adapter: `AdminClient` backed by the real Supabase service-role client. */
export function createSupabaseAdminClient(admin: SupabaseClient): AdminClient {
  return {
    async claimDueEnrollments(limit, leaseSeconds) {
      const { data, error } = await admin.rpc("fn_claim_due_followup_enrollments", {
        p_limit: limit,
        p_lease_seconds: leaseSeconds,
      });
      if (error) throw new Error(error.message);
      return (data ?? []) as EnrollmentRow[];
    },
    async loadFlowGraph(orgId, versionId) {
      const { data, error } = await admin
        .from("followup_flow_versions")
        .select("graph")
        .eq("organization_id", orgId)
        .eq("id", versionId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return flowGraphSchema.parse(data.graph);
    },
    async loadLeadFacts(orgId, contactId) {
      const { data, error } = await admin
        .from("crm_leads")
        .select("stage_id, tags")
        .eq("organization_id", orgId)
        .eq("contact_id", contactId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return { lead_stage: data?.stage_id ?? null, tags: data?.tags ?? [] };
    },
    async loadEnrollmentEvents(enrollmentId) {
      const { data, error } = await admin
        .from("followup_enrollment_events")
        .select("node_id, idempotency_key, event_type")
        .eq("enrollment_id", enrollmentId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async loadLastInboundText(orgId, contactId) {
      const { data, error } = await admin
        .from("messages")
        .select("body")
        .eq("organization_id", orgId)
        .eq("contact_id", contactId)
        .eq("direction", "inbound")
        .order("sent_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return typeof data?.body === "string" ? data.body : null;
    },
    async loadPublishedAgentHours(orgId) {
      const { data: agent, error: aErr } = await admin
        .from("ai_agents")
        .select("published_version_id")
        .eq("organization_id", orgId)
        .eq("is_default", true)
        .limit(1)
        .maybeSingle();
      if (aErr) throw new Error(aErr.message);
      const versionId = (agent as { published_version_id?: string | null } | null)?.published_version_id;
      if (!versionId) return null;
      const { data: version, error: vErr } = await admin
        .from("ai_agent_versions")
        .select("trigger_config")
        .eq("organization_id", orgId)
        .eq("id", versionId)
        .maybeSingle();
      if (vErr) throw new Error(vErr.message);
      return version?.trigger_config ?? null;
    },
    async textoDoItemDeCatalogo(orgId, itemId) {
      return textoDoItemParaEnvio(admin, orgId, itemId);
    },
    async consultarGestao(orgId, contactId, fonte, texto) {
      const { data, error } = await admin
        .from("contacts")
        .select("phone_number")
        .eq("organization_id", orgId)
        .eq("id", contactId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const phone = typeof data?.phone_number === "string" ? data.phone_number : null;
      return executarConsultaDoBot(admin, orgId, phone, fonte, texto);
    },
    async fixarAssistente(orgId, conversationId, agentId) {
      const { data: agente, error: aErr } = await admin
        .from("ai_agents")
        .select("id, published_version_id")
        .eq("organization_id", orgId)
        .eq("id", agentId)
        .is("archived_at", null)
        .maybeSingle();
      if (aErr) throw new Error(aErr.message);
      const publicado = (agente as { published_version_id?: string | null } | null)?.published_version_id;
      if (!publicado) return;
      const { error } = await admin
        .from("conversations")
        .update({
          active_ai_agent_id: agentId,
          active_agent_set_at: new Date().toISOString(),
        })
        .eq("organization_id", orgId)
        .eq("id", conversationId);
      if (error) throw new Error(error.message);
    },
    async requestBotHandoff(enrollment, pedido) {
      await gravarAvisoDePessoa(
        {
          marcarHumano: async (orgId, contactId) => {
            const { error } = await admin
              .from("contacts")
              .update({ force_human: true })
              .eq("id", contactId)
              .eq("organization_id", orgId);
            if (error) throw new Error(error.message);
          },
          atribuir: async (orgId, conversationId, userId) => {
            const { data, error } = await admin.rpc("fn_conversation_assign", {
              p_organization_id: orgId,
              p_conversation_id: conversationId,
              p_to_user_id: userId,
              p_reason: "handoff",
              p_enforce_expected: false,
            });
            if (error || (Array.isArray(data) && data.length === 0)) {
              logger.warn("bot.handoff.assign_failed", {
                organization_id: orgId,
                error: error?.message ?? "conversation_not_found",
              });
              throw new Error(error?.message ?? "conversation_not_found");
            }
          },
          abrirCentral: async (item) => {
            const { error } = await admin.from("agent_inbox_items").insert({
              organization_id: item.organization_id,
              kind: "handoff",
              severity: "critical",
              title: item.title,
              body: item.body,
              ref_kind: "contact",
              ref_id: item.ref_id,
            });
            if (error) throw new Error(error.message);
          },
        },
        enrollment,
        pedido,
      );
    },
    async insertEnrollmentEvent(event) {
      const { error } = await admin.from("followup_enrollment_events").insert(event);
      if (error) {
        if (error.code === "23505") return { inserted: false };
        throw new Error(error.message);
      }
      return { inserted: true };
    },
    async updateEnrollment(id, orgId, patch) {
      const { error } = await admin.from("followup_enrollments").update(patch).eq("id", id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
    },
    async botDeveFicarQuieto(orgId, pointerId) {
      const { data: pointer, error } = await admin
        .from("followup_flow_pointers")
        .select("purpose")
        .eq("organization_id", orgId)
        .eq("id", pointerId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (pointer?.purpose !== "bot") return false;
      const tem = await empresaTemAssistentePublicadoNoCliente(admin, orgId);
      return menuDoBotDeveCalar(pointer.purpose, tem);
    },
    async loadFlowPointerName(orgId, pointerId) {
      const { data, error } = await admin
        .from("followup_flow_pointers")
        .select("name")
        .eq("organization_id", orgId)
        .eq("id", pointerId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data?.name ?? null;
    },
    async insertDeadInboxItem(item) {
      const { error } = await admin.from("agent_inbox_items").insert({
        organization_id: item.organization_id,
        kind: "followup_dead",
        severity: "warn",
        title: item.title,
        body: item.body,
        ref_kind: "followup_enrollment",
        ref_id: item.ref_id,
      });
      if (error) throw new Error(error.message);
    },
  };
}

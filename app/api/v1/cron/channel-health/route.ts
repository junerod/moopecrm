/**
 * channel-health — o vigia que PERGUNTA se a conexão está de pé.
 *
 * ─── Por que perguntar, se o webhook já conta ──────────────────────────────
 *
 * Porque o webhook emudece exatamente quando mais falta. Ele avisa em segundos
 * enquanto o transporte está vivo; quando o transporte morre, o container cai ou
 * a assinatura do webhook se perde, não chega evento nenhum — e "nenhum evento"
 * é indistinguível de "tudo bem". A coluna segue dizendo `WORKING` para sempre.
 *
 * Foi assim que uma desconexão real passou horas despercebida numa instalação de
 * verdade: nada quebrou, nada alertou, e o dono só descobriu ao estranhar que
 * ninguém escrevia e ir olhar por conta própria.
 *
 * Este cron fecha esse buraco pelo único jeito que existe: fazendo a pergunta.
 * Silêncio deixa de ser resposta.
 *
 * ─── O que ele NÃO faz ─────────────────────────────────────────────────────
 *
 * Não reinicia sessão. Religar sozinho uma conexão que caiu por bloqueio da
 * plataforma é a receita para transformar uma suspensão temporária em definitiva
 * — e reconectar exige, com frequência, um humano com o celular na mão. O vigia
 * informa; a decisão é de quem lê.
 *
 * ─── E o watchdog do worker, que RELIGA? ───────────────────────────────────
 *
 * `lib/agent-engine/edge/crm/session-reconciler.ts` religa. STOPPED sobe na
 * hora (contêiner reiniciado, credencial no volume). FAILED só quando o
 * aparelho continua pareado: a queda foi do serviço, e a sonda é um start
 * sem logout, no máximo a cada 30 minutos (`lib/channels/religamento.ts`).
 * Sem pareamento, ou com QR na tela, nada religa sozinho — banimento e
 * logout continuam pedindo uma pessoa. Este cron não sonda: quem sonda é
 * o worker, que é o processo que de fato acorda.
 *
 * Auth: Bearer INTERNAL_CRON_SECRET|INTERNAL_SECRET (fail-closed), como os demais.
 *
 * NOTA DE DEPLOY: o agendamento vive no serviço `scheduler` do
 * `docker-compose.prod.yml` — não há `vercel.json` neste repo (self-host).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  DEFAULT_CHANNEL_PROVIDER,
  getAdapter,
  resolveSessionRef,
  type ChannelProvider,
  type ChannelSessionRef,
} from "@/lib/channels";
import {
  resolverAvisosDeSessoesMortas,
  sincronizarSaudeDaConexao,
} from "@/lib/channels/health";
import { vigiarSilencioDoAssistente } from "@/lib/ai/silencio-do-assistente";
import { acordarHistoricosPendentesDaOrg } from "@/lib/waha/historico-sem-resposta";
import { webhookEstaAtrasado } from "@/lib/channels/atraso-do-webhook";
import { sincronizarAvisoDeWebhook } from "@/lib/channels/aviso-webhook-atrasado";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Teto por rodada. Cada sessão é uma chamada de rede ao transporte. */
const LIMITE = 50;

type LinhaDeSessao = ChannelSessionRef & {
  id: string;
  organization_id: string;
  status: string | null;
  display_name: string | null;
  phone_number: string | null;
  archived_at: string | null;
};

async function handle(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();

  const auth = req.headers.get("authorization") ?? "";
  const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  const accepted = [env.INTERNAL_CRON_SECRET, env.INTERNAL_SECRET].filter(Boolean);
  if (accepted.length === 0 || !provided || !accepted.includes(provided)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }

  const admin = createAdminClient();

  // Arquivada não é vigiada: ela foi desligada de propósito, e avisar que uma
  // conexão aposentada está parada é exatamente o ruído que faz o operador
  // ignorar a Central.
  const { data, error } = await admin
    .from("channel_sessions")
    .select(
      `id, organization_id, status, display_name, phone_number, archived_at, ${CHANNEL_SESSION_REF_COLUMNS}`,
    )
    .is("archived_at", null)
    .limit(LIMITE);

  if (error) {
    logger.error("[channel-health] query falhou", { detail: error.message, requestId });
    return fail("internal_error", error.message, 500, { requestId });
  }

  const sessoes = (data ?? []) as LinhaDeSessao[];
  const avisosMortos = await resolverAvisosDeSessoesMortas(admin);
  let verificadas = 0;
  const desfechos: Record<string, number> = { avisos_mortos: avisosMortos };

  for (const s of sessoes) {
    // Pergunta ao CANAL, não ao provider: quem tem sessão para consultar
    // implementa `checkHealth`; quem não tem simplesmente não o expõe, e o vigia
    // segue adiante sem nunca perguntar QUEM ele é — o invariante 1 da doutrina.
    const adapter = getAdapter((s.provider ?? DEFAULT_CHANNEL_PROVIDER) as ChannelProvider);
    const sessionRef = resolveSessionRef(s);
    if (!adapter.checkHealth || !sessionRef) continue;

    try {
      let saude = await adapter.checkHealth({
        organizationId: s.organization_id,
        sessionRef,
      });
      verificadas++;

      // STOPPED com credencial no disco: tenta subir de novo ANTES de avisar.
      // Se voltar, o episódio nem abre. FAILED e QR ficam de fora — o adapter
      // só implementa este verbo para o estado em que religar sozinho é seguro.
      const parada = (saude.status ?? "").toUpperCase() === "STOPPED";
      if (saude.reachable && parada && adapter.resumeIfStopped) {
        try {
          const retomada = await adapter.resumeIfStopped({
            organizationId: s.organization_id,
            sessionRef,
          });
          if (retomada.status) {
            saude = { ...saude, status: retomada.status };
          }
        } catch (err) {
          logger.warn("[channel-health] retomada falhou", {
            sessionId: s.id,
            detail: err instanceof Error ? err.message : "erro",
            requestId,
          });
        }
      }

      // O status novo vale para o banco, mas SÓ quando deu para perguntar:
      // gravar por cima com um erro de rede transitório trocaria informação boa
      // por ruído, e é o mesmo cuidado que a tela de conexões já toma.
      let statusFinal = s.status;
      if (saude.reachable && saude.status && saude.status !== s.status) {
        statusFinal = saude.status;
        const agora = new Date().toISOString();
        await admin
          .from("channel_sessions")
          .update({ status: saude.status, last_status_change_at: agora })
          .eq("id", s.id)
          .eq("organization_id", s.organization_id);
      }

      const apelido = s.display_name ?? s.phone_number ?? "sem nome";

      if ((statusFinal ?? "").toUpperCase() === "WORKING" && adapter.amostraDeRecencia) {
        try {
          const aparelhoMs = (await adapter.amostraDeRecencia({
            organizationId: s.organization_id,
            sessionRef,
          })) ?? 0;
          const { data: ultima } = await admin
            .from("messages")
            .select("sent_at")
            .eq("organization_id", s.organization_id)
            .eq("channel_session_id", s.id)
            .order("sent_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          const crmMs = ultima?.sent_at ? Date.parse(ultima.sent_at) : 0;
          const atrasado = webhookEstaAtrasado({
            aparelhoMs,
            crmMs: Number.isFinite(crmMs) ? crmMs : 0,
            agoraMs: Date.now(),
          });
          await sincronizarAvisoDeWebhook(admin, {
            organizationId: s.organization_id,
            channelSessionId: s.id,
            apelido,
            atrasado,
          });
        } catch (err) {
          logger.warn("[channel-health] sonda do webhook falhou", {
            sessionId: s.id,
            detail: err instanceof Error ? err.message : "erro",
            requestId,
          });
        }
      }

      const desfecho = await sincronizarSaudeDaConexao(
        admin,
        { id: s.id, organization_id: s.organization_id, status: statusFinal },
        saude,
        apelido,
      );
      desfechos[desfecho] = (desfechos[desfecho] ?? 0) + 1;
    } catch (err) {
      // Uma sessão problemática não derruba o lote — as outras ainda precisam
      // ser vigiadas, e é justamente numa rodada assim que alguma pode ter caído.
      logger.warn("[channel-health] falhou numa sessão", {
        sessionId: s.id,
        detail: err instanceof Error ? err.message : "erro",
        requestId,
      });
    }
  }

  // WORKING não prova que o aviso da mensagem chega. O outro silêncio — fila
  // sem turno — não mora no status, então o laço de cima não o vê.
  const orgs = [...new Set(sessoes.map((s) => s.organization_id))];
  for (const organizationId of orgs) {
    try {
      const silencio = await vigiarSilencioDoAssistente(admin, organizationId);
      desfechos[`silencio_${silencio}`] = (desfechos[`silencio_${silencio}`] ?? 0) + 1;
    } catch (err) {
      logger.warn("[channel-health] silêncio do assistente falhou", {
        organizationId,
        detail: err instanceof Error ? err.message : "erro",
        requestId,
      });
    }
    try {
      const acordadas = await acordarHistoricosPendentesDaOrg(admin, organizationId);
      if (acordadas > 0) desfechos.historico_acordado = (desfechos.historico_acordado ?? 0) + acordadas;
    } catch (err) {
      logger.warn("[channel-health] histórico sem resposta não acordou", {
        organizationId,
        detail: err instanceof Error ? err.message : "erro",
        requestId,
      });
    }
  }

  return ok({ sessoes: sessoes.length, verificadas, ...desfechos }, { requestId });
}

export const GET = handle;
export const POST = handle;

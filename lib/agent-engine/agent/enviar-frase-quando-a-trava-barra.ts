/**
 * Manda a frase curta quando o rascunho foi barrado e nada saiu.
 *
 * Passa pela mesma cadeia de todo envio. O spinning fica desarmado pela mesma
 * conta do aviso de escalação: uma frase de código, repetida no número, seria
 * vetada a partir da terceira e o cliente voltaria ao silêncio que isto existe
 * para acabar. A frase não entra na janela que julga os outros envios.
 *
 * A camada semântica de promessa não roda aqui. Ela é um modelo, e a frase
 * de passagem para a equipe pode ser lida como compromisso. O gate
 * determinístico de preço continua armado — a frase não tem valor. Quem pediu
 * para parar, quem está com humano e a janela fechada continuam vetando.
 * `casesEnabled` fica no default (false): a frase CITA a equipe porque a
 * conversa realmente vai para ela, e o detector de promessa-de-humano não
 * pode calar esse aviso.
 */
import type pg from "pg";

import type { ChannelAdapter, ChannelSendResult } from "../channel-adapter";
import { runBeforeSend } from "../guardrails/before-send";
import {
  FRASES_QUANDO_A_TRAVA_BARRA,
  fraseQuandoATravaBarra,
} from "../guardrails/frase-quando-a-trava-barra";
import type { LgpdInput } from "../guardrails/lgpd/legal-basis";
import type { Logger } from "../obs/logger";

/** Fora de 1..n do turno e fora do 0 do aviso de escalação. */
export const SEQ_DA_FRASE_DE_ESPERA = 90;

export async function enviarFraseQuandoATravaBarra(
  pool: pg.Pool,
  ids: {
    tenantId: string;
    leadId: string;
    conversationId: string;
    channelSessionId: string;
    jobId: string;
  },
  opts: {
    channel: ChannelAdapter;
    optedOutThisTurn: boolean;
    now: Date;
    log: Logger;
    lgpd?: LgpdInput;
    agentId?: string | null;
    disclosureMode?: "inject" | "veto";
    sleep?: (ms: number) => Promise<void>;
  },
): Promise<ChannelSendResult | null> {
  const { rows: jaEnviadas } = await pool.query<{ id: string }>(
    `select id from messages
      where organization_id = $1 and conversation_id = $2
        and direction = 'outbound' and body = any($3::text[])
      limit 1`,
    [ids.tenantId, ids.conversationId, [...FRASES_QUANDO_A_TRAVA_BARRA]],
  );
  if (jaEnviadas[0]) {
    opts.log.info("frase de espera já saiu nesta conversa — não repete");
    return null;
  }

  const body = fraseQuandoATravaBarra(ids.leadId);
  try {
    const chain = await runBeforeSend({
      pool,
      log: opts.log,
      tenantId: ids.tenantId,
      leadId: ids.leadId,
      jobId: ids.jobId,
      conversationId: ids.conversationId,
      channelSessionId: ids.channelSessionId,
      body,
      optedOutThisTurn: opts.optedOutThisTurn,
      enforceSpinning: false,
      crmDailyLimit: null,
      now: opts.now,
      ...(opts.sleep !== undefined ? { sleep: opts.sleep } : {}),
      ...(opts.lgpd !== undefined ? { lgpd: opts.lgpd } : {}),
      ...(opts.agentId !== undefined ? { agentId: opts.agentId } : {}),
      ...(opts.disclosureMode !== undefined ? { disclosureMode: opts.disclosureMode } : {}),
      send: (finalBody) =>
        opts.channel.send({
          tenantId: ids.tenantId,
          leadId: ids.leadId,
          jobId: ids.jobId,
          seq: SEQ_DA_FRASE_DE_ESPERA,
          conversationId: ids.conversationId,
          body: finalBody,
        }),
    });
    if (chain.status === "vetoed") {
      opts.log.info("frase de espera vetada — o rascunho continua barrado", { code: chain.code });
      return null;
    }
    opts.log.info("frase de espera enviada depois que a trava barrou o rascunho", {
      kind: chain.outcome.kind,
    });
    return chain.outcome;
  } catch (err) {
    opts.log.warn("frase de espera não saiu", {
      error: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
    return null;
  }
}

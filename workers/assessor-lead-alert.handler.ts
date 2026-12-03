import type { EventHandler, EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { createAdminClient } from "@/lib/supabase/admin";

import { CONSUMER_ALERTA_LEAD, EVENTO_ALERTA_LEAD } from "@/lib/assessor/destino";
import { executarEntrega } from "@/lib/assessor/fila-lead";

/**
 * A fila do cron e do worker. A tentativa imediata, na entrada da mensagem,
 * usa a mesma `executarEntrega`. Falha volta como `retry` — o drain não
 * marca `dead`.
 */
export async function entregarAlertaDeLeadDaFila(row: EventRow): Promise<HandlerResult> {
  try {
    return await executarEntrega(createAdminClient(), row);
  } catch (err) {
    return {
      consumer_key: CONSUMER_ALERTA_LEAD,
      status: "retry",
      retry_at: new Date(Date.now() + 60_000).toISOString(),
      detail: err instanceof Error ? err.message.slice(0, 160) : "excecao",
    };
  }
}

export const assessorLeadAlertHandler: EventHandler = {
  key: CONSUMER_ALERTA_LEAD,
  events: [EVENTO_ALERTA_LEAD],
  handle: entregarAlertaDeLeadDaFila,
};

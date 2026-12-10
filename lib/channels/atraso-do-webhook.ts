/**
 * O aparelho já tem a mensagem e o CRM ainda não.
 *
 * É o sinal que o ENOTFOUND deixa: a sessão segue "no ar", o POST do webhook
 * nem sai do contêiner, e a tela de execuções continua verde. Três minutos de
 * folga cobrem o atraso normal de um evento. Grupo e status não entram — o
 * CRM não grava esses de propósito, e contá-los acusaria um atraso que não é.
 */
import { instanteDoChat, timestampDoChat } from "@/lib/waha/historico";

export const FOLGA_WEBHOOK_MS = 3 * 60 * 1000;

export function idPareceConversaIgnorada(id: string): boolean {
  return /@(g\.us|broadcast|newsletter)$/.test(id) || id.startsWith("status@");
}

export function idBrutoDoChat(item: unknown): string | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  if (typeof o.id === "string" && o.id.length > 0) return o.id;
  if (o.id && typeof o.id === "object") {
    const ser = (o.id as { _serialized?: unknown })._serialized;
    if (typeof ser === "string" && ser.length > 0) return ser;
  }
  return null;
}

/** Ms da conversa 1-a-1 mais recente. Zero se a amostra não tem nenhuma. */
export function recenciaDeConversasUmAUm(chats: unknown[]): number {
  let max = 0;
  for (const chat of chats) {
    const id = idBrutoDoChat(chat);
    if (!id || idPareceConversaIgnorada(id)) continue;
    const ms = instanteDoChat(timestampDoChat(chat));
    if (ms > max) max = ms;
  }
  return max;
}

export function webhookEstaAtrasado(input: {
  aparelhoMs: number;
  crmMs: number;
  agoraMs: number;
}): boolean {
  if (input.aparelhoMs <= 0) return false;
  if (input.aparelhoMs > input.agoraMs + 5 * 60 * 1000) return false;
  return input.aparelhoMs - input.crmMs >= FOLGA_WEBHOOK_MS;
}

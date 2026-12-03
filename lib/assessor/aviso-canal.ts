import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";
import { getWahaClient } from "@/lib/waha/client";
import { destinoDeEnvioWaha } from "@/lib/waha/resolve-contact-whatsapp-id";
import {
  chaveTelefone,
  destinoCompativelComPedido,
  sessaoDaPropriaOrganizacao,
  soEnviaParaLiberados,
  type SessaoDaOrg,
} from "./destino";
import { comRetry } from "./fanout";

type Admin = ReturnType<typeof createAdminClient>;

function chatIdBruto(phone: string): string | null {
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return null;
  const full = d.startsWith("55") ? d : `55${d}`;
  return `${full}@c.us`;
}

/**
 * Aviso pelo WhatsApp da própria organização.
 * Não pega emprestada a linha de outra empresa: lead da Rodrigues não pode
 * sair pelo comercial da Moope.
 */
export async function avisarPeloWhatsappDoCrm(
  admin: Admin,
  organizationId: string,
  phones: string[],
  text: string,
  liberados: readonly string[],
): Promise<Array<{ phone: string; ok: boolean; error?: string }>> {
  const permitidos = soEnviaParaLiberados(phones, liberados);
  const recusados = phones
    .filter((phone) => !permitidos.some((ok) => chaveTelefone(ok) === chaveTelefone(phone)))
    .map((phone) => ({ phone, ok: false as const, error: "destino_nao_liberado" }));
  const client = getWahaClient();
  const saida: Array<{ phone: string; ok: boolean; error?: string }> = [];
  if (!client || !permitidos.length) {
    return [
      ...recusados,
      ...permitidos.map((phone) => ({
        phone,
        ok: false as const,
        error: client ? "empty" : "waha_unavailable",
      })),
    ];
  }

  const { data: sessions } = await admin
    .from("channel_sessions")
    .select("phone_number, status, provider, waha_session_name, organization_id, archived_at")
    .eq("organization_id", organizationId)
    .eq("provider", "waha")
    .eq("status", "WORKING")
    .is("archived_at", null);
  const sessoes: SessaoDaOrg[] = (sessions ?? []).map((s) => ({
    organization_id: s.organization_id,
    status: s.status,
    nome_da_sessao: s.waha_session_name,
    archived_at: s.archived_at,
  }));
  const nome = sessaoDaPropriaOrganizacao(sessoes, organizationId);
  if (!nome) {
    return [
      ...recusados,
      ...permitidos.map((phone) => ({ phone, ok: false as const, error: "waha_session_down" })),
    ];
  }

  const settled = await Promise.allSettled(
    permitidos.map(async (phone) => {
      const bruto = chatIdBruto(phone);
      if (!bruto) return { phone, ok: false, error: "invalid_phone" };
      await comRetry(3, async () => {
        const resolvido = await destinoDeEnvioWaha(client, nome, bruto);
        const chatId = destinoCompativelComPedido(bruto, resolvido);
        await client.sendMessage(nome, chatId, text);
      });
      return { phone, ok: true };
    }),
  );
  for (let i = 0; i < permitidos.length; i += 1) {
    const row = settled[i]!;
    if (row.status === "fulfilled") {
      saida.push(row.value);
      continue;
    }
    const err = row.reason instanceof Error ? row.reason.message : "send_failed";
    logger.warn("assessor: aviso pelo WhatsApp do CRM falhou", {
      detail: err.slice(0, 160),
    });
    saida.push({ phone: permitidos[i]!, ok: false, error: err });
  }
  return [...recusados, ...saida];
}

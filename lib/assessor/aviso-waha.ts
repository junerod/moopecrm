import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";
import { getWahaClient } from "@/lib/waha/client";
import { destinoDeEnvioWaha } from "@/lib/waha/resolve-contact-whatsapp-id";
import { comRetry } from "./fanout";

type Admin = ReturnType<typeof createAdminClient>;

function chatIdBruto(phone: string): string | null {
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return null;
  const full = d.startsWith("55") ? d : `55${d}`;
  return `${full}@c.us`;
}

/**
 * Aviso no WhatsApp da linha comercial do CRM.
 * Não exige que a pessoa tenha falado com o Meu Assessor.
 */
export async function avisarPeloWhatsappDoCrm(
  admin: Admin,
  phones: string[],
  text: string,
): Promise<Array<{ phone: string; ok: boolean; error?: string }>> {
  const client = getWahaClient();
  const saida: Array<{ phone: string; ok: boolean; error?: string }> = [];
  if (!client || !phones.length) {
    return phones.map((phone) => ({
      phone,
      ok: false,
      error: client ? "empty" : "waha_unavailable",
    }));
  }

  const { data: sessions } = await admin
    .from("channel_sessions")
    .select("phone_number, status, provider, waha_session_name")
    .eq("provider", "waha")
    .eq("status", "WORKING");
  const sessao = (sessions ?? []).find((s) =>
    String(s.phone_number || "")
      .replace(/\D/g, "")
      .endsWith("2089343"),
  );
  const nome = sessao?.waha_session_name;
  if (!nome) {
    return phones.map((phone) => ({ phone, ok: false, error: "waha_session_down" }));
  }

  const settled = await Promise.allSettled(
    phones.map(async (phone) => {
      const bruto = chatIdBruto(phone);
      if (!bruto) return { phone, ok: false, error: "invalid_phone" };
      await comRetry(3, async () => {
        const chatId = await destinoDeEnvioWaha(client, nome, bruto);
        await client.sendMessage(nome, chatId, text);
      });
      return { phone, ok: true };
    }),
  );
  for (let i = 0; i < phones.length; i += 1) {
    const row = settled[i]!;
    if (row.status === "fulfilled") {
      saida.push(row.value);
      continue;
    }
    const err = row.reason instanceof Error ? row.reason.message : "send_failed";
    logger.warn("assessor: aviso pelo WhatsApp do CRM falhou", {
      phone: phones[i],
      detail: err.slice(0, 160),
    });
    saida.push({ phone: phones[i]!, ok: false, error: err });
  }
  return saida;
}

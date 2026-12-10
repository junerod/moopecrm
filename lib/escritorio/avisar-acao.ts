/**
 * Aviso no Meu Assessor quando o escritório se move.
 *
 * Não usa a fila de "cliente novo": aquela manda uma vez por conversa.
 * Aqui cada ação (consulta marcada, coluna, conversa) avisa de novo.
 * Sem telefone no cadastro do Assessor, não faz nada e não derruba a marcação.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { chamarAssessor } from "@/lib/assessor/cliente";
import { lerAssessorNasSettings } from "@/lib/assessor/config";
import { textoDoAviso } from "@/lib/escritorio/secretaria";

type Admin = SupabaseClient;

export async function avisarAcaoNoAssessor(
  admin: Admin,
  entrada: {
    organizationId: string;
    assunto: string;
    detalhe: string;
    nome?: string | null;
    telefone?: string | null;
  },
): Promise<void> {
  try {
    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const daLista = cfg.contacts.filter((c) => c.leadEnabled).map((c) => c.phone);
    const phones = daLista.length > 0 ? daLista : cfg.enabled && cfg.phone ? [cfg.phone] : [];
    if (phones.length === 0) return;
    const texto = textoDoAviso({ assunto: entrada.assunto, detalhe: entrada.detalhe });
    await chamarAssessor({
      action: "alert",
      notice: "office_action",
      phones,
      client_name: entrada.nome || "Cliente",
      client_phone: entrada.telefone || null,
      preview: texto.slice(0, 180),
      organization: org?.display_name || "CRM",
    });
  } catch (err) {
    logger.warn("assessor: aviso de ação do escritório não saiu", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

/**
 * GET/PUT /api/v1/integrations/facejus/secretaria
 *
 * Interruptor da secretaria. Só a empresa ligada como escritório.
 * Desligar tira a publicação deste agente e de mais ninguém.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  desligarSecretariaDoEscritorio,
  ligarSecretariaDoEscritorio,
} from "@/lib/escritorio/agente-secretaria";
import {
  EXPEDIENTE_PADRAO,
  gravarConfigDaSecretaria,
  lerConfigDaSecretaria,
  type ConfigDaSecretaria,
} from "@/lib/escritorio/secretaria";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpo = z.object({
  agente_ligado: z.boolean(),
  expediente: z
    .object({
      timezone: z.string().min(1).default(EXPEDIENTE_PADRAO.timezone),
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
      weekdays: z.array(z.number().int().min(0).max(6)).min(1),
    })
    .superRefine((val, ctx) => {
      const minutos = (hora: string) => {
        const pedacos = hora.split(":");
        return Number(pedacos[0] ?? 0) * 60 + Number(pedacos[1] ?? 0);
      };
      if (minutos(val.end) <= minutos(val.start)) {
        ctx.addIssue({ code: "custom", path: ["end"], message: "fim" });
      }
    })
    .optional(),
  cidades: z
    .array(
      z.object({
        nome: z.string().min(1).max(80),
        advogado_user_id: z.string().uuid().nullable(),
      }),
    )
    .max(40)
    .optional(),
  secretaria_user_id: z.string().uuid().nullable().optional(),
});

function paraCliente(config: ConfigDaSecretaria) {
  return {
    agente_ligado: config.agenteLigado,
    expediente: config.expediente,
    cidades: config.cidades.map((c) => ({ nome: c.nome, advogado_user_id: c.advogadoUserId })),
    secretaria_user_id: config.secretariaUserId,
  };
}

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "moope_connections" });
  if (!authz.ok) return authz.response;
  const admin = createAdminClient();
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", authz.org.orgId)
    .maybeSingle();
  return ok(paraCliente(lerConfigDaSecretaria(data?.settings)), { requestId });
}

export async function PUT(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "moope_connections" });
  if (!authz.ok) return authz.response;
  const parsed = corpo.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Revise horário, cidades e quem distribui.", 422, { requestId });
  }

  const admin = createAdminClient();
  const { data: org } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", authz.org.orgId)
    .maybeSingle();
  const atual = lerConfigDaSecretaria(org?.settings);
  const pedido: ConfigDaSecretaria = {
    agenteLigado: parsed.data.agente_ligado,
    expediente: parsed.data.expediente ?? atual.expediente,
    cidades:
      parsed.data.cidades?.map((c) => ({ nome: c.nome.trim(), advogadoUserId: c.advogado_user_id })) ??
      atual.cidades,
    secretariaUserId:
      parsed.data.secretaria_user_id === undefined ? atual.secretariaUserId : parsed.data.secretaria_user_id,
  };

  let motivo: string | null = null;
  if (pedido.agenteLigado) {
    const resultado = await ligarSecretariaDoEscritorio(admin, authz.org.orgId, authz.user.id, pedido);
    if (!resultado.ok) {
      pedido.agenteLigado = false;
      motivo = resultado.motivo ?? "no_model";
    }
  } else {
    await desligarSecretariaDoEscritorio(admin, authz.org.orgId);
  }

  const settings = gravarConfigDaSecretaria(org?.settings, pedido);
  const { error } = await admin
    .from("organizations")
    .update({ settings })
    .eq("id", authz.org.orgId);
  if (error) {
    return fail("internal_error", "Não salvou a secretaria.", 500, { requestId });
  }

  await audit({
    action: pedido.agenteLigado ? "escritorio.secretaria_ligada" : "escritorio.secretaria_desligada",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: { motivo },
  });

  return ok({ ...paraCliente(pedido), motivo }, { requestId });
}

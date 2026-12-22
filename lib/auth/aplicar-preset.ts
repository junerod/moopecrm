import { ehPresetDeAcesso, niveisDoPreset, MODULOS_DE_ACESSO } from "@/lib/auth/acesso";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

export interface FunilDoConvite {
  pipeline_id: string;
  pode_ver: boolean;
  pode_atender: boolean;
}

export async function aplicarPresetNoMembro(
  admin: Admin,
  orgId: string,
  userId: string,
  preset: string,
  funis?: { escopo: "todos" | "escolhidos"; itens: FunilDoConvite[] },
): Promise<void> {
  if (!ehPresetDeAcesso(preset) || preset === "papel") return;
  const niveis = niveisDoPreset(preset);
  if (!niveis) return;
  const escopo = funis?.escopo === "escolhidos" ? "escolhidos" : "todos";
  await admin.from("member_access").upsert({
    organization_id: orgId,
    user_id: userId,
    personalizado: true,
    funil_escopo: escopo,
    updated_at: new Date().toISOString(),
  });
  await admin.from("member_module_access").delete().eq("organization_id", orgId).eq("user_id", userId);
  await admin.from("member_module_access").insert(
    MODULOS_DE_ACESSO.map((modulo) => ({
      organization_id: orgId,
      user_id: userId,
      module_key: modulo,
      nivel: niveis[modulo],
    })),
  );
  await admin.from("user_pipeline_access").delete().eq("organization_id", orgId).eq("user_id", userId);
  if (escopo !== "escolhidos") return;
  const pedidos = (funis?.itens ?? []).filter((item) => item.pode_ver);
  if (pedidos.length === 0) return;
  const { data: daEmpresa } = await admin
    .from("crm_pipelines")
    .select("id")
    .eq("organization_id", orgId)
    .in(
      "id",
      pedidos.map((item) => item.pipeline_id),
    );
  const permitidos = new Set((daEmpresa ?? []).map((row) => row.id));
  const linhas = pedidos
    .filter((item) => permitidos.has(item.pipeline_id))
    .map((item) => ({
      organization_id: orgId,
      user_id: userId,
      pipeline_id: item.pipeline_id,
      pode_ver: true,
      pode_atender: item.pode_atender,
    }));
  if (linhas.length) await admin.from("user_pipeline_access").insert(linhas);
}

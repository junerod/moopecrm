import { ehPresetDeAcesso, niveisDoPreset, MODULOS_DE_ACESSO } from "@/lib/auth/acesso";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

export async function aplicarPresetNoMembro(
  admin: Admin,
  orgId: string,
  userId: string,
  preset: string,
): Promise<void> {
  if (!ehPresetDeAcesso(preset) || preset === "papel") return;
  const niveis = niveisDoPreset(preset);
  if (!niveis) return;
  await admin.from("member_access").upsert({
    organization_id: orgId,
    user_id: userId,
    personalizado: true,
    funil_escopo: "todos",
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
}

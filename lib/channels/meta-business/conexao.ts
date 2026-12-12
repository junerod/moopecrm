/**
 * Token do Meta Business, cifrado, em organizations.settings.
 * A tela nunca recebe o token.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { decryptWebhookSecret, encryptWebhookSecret } from "@/lib/webhooks/secrets";

const CHAVE = "meta_business";

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export interface ConexaoDoNegocio {
  token: string;
  nome: string | null;
  userId: string | null;
}

export async function lerConexaoNegocio(
  admin: SupabaseClient,
  organizationId: string,
): Promise<ConexaoDoNegocio | null> {
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error || !data) return null;
  const bloco = obj(obj(data.settings)?.[CHAVE]);
  const cifrado = typeof bloco?.token_cifrado === "string" ? bloco.token_cifrado : "";
  if (!cifrado) return null;
  const token = await decryptWebhookSecret(admin, cifrado);
  if (!token) return null;
  return {
    token,
    nome: typeof bloco?.nome === "string" ? bloco.nome : null,
    userId: typeof bloco?.user_id === "string" ? bloco.user_id : null,
  };
}

export async function gravarConexaoNegocio(
  admin: SupabaseClient,
  input: { organizationId: string; token: string; nome: string | null; userId: string },
): Promise<boolean> {
  const cifrado = await encryptWebhookSecret(admin, input.token);
  if (!cifrado) return false;
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", input.organizationId)
    .maybeSingle();
  if (error || !data) return false;
  const atuais = obj(data.settings) ?? {};
  const { error: upd } = await admin
    .from("organizations")
    .update({
      settings: {
        ...atuais,
        [CHAVE]: {
          token_cifrado: cifrado,
          nome: input.nome,
          user_id: input.userId,
          conectado_em: new Date().toISOString(),
        },
      },
    } as never)
    .eq("id", input.organizationId);
  return !upd;
}

export async function apagarConexaoNegocio(
  admin: SupabaseClient,
  organizationId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error || !data) return false;
  const atuais = { ...(obj(data.settings) ?? {}) };
  delete atuais[CHAVE];
  const { error: upd } = await admin
    .from("organizations")
    .update({ settings: atuais } as never)
    .eq("id", organizationId);
  return !upd;
}

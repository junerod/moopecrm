"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit";
import { loadAuthUser, mfaEmDivida, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { env } from "@/lib/env";
import { origemDoPedido, retornoAceito } from "@/lib/mcp/oauth/contrato";
import { clienteConhecido, emitirCodigo } from "@/lib/mcp/oauth/loja";

function origem(): Promise<string> {
  return headers().then((h) => {
    return (
      origemDoPedido(h.get("x-forwarded-host") ?? h.get("host"), h.get("x-forwarded-proto")) ??
      env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")
    );
  });
}

function voltar(form: FormData, erro: string): string {
  const q = new URLSearchParams({
    erro,
    response_type: "code",
    client_id: String(form.get("client_id") ?? ""),
    redirect_uri: String(form.get("redirect_uri") ?? ""),
    code_challenge: String(form.get("code_challenge") ?? ""),
    code_challenge_method: String(form.get("code_challenge_method") ?? ""),
    state: String(form.get("state") ?? ""),
  });
  return `/conectar-chatgpt?${q.toString()}`;
}

/** A pessoa já entrou. Isto entrega o código ao ChatGPT, da empresa dela. */
export async function autorizarChatGpt(form: FormData): Promise<void> {
  const redirectUri = String(form.get("redirect_uri") ?? "");
  const clientId = String(form.get("client_id") ?? "");
  const challenge = String(form.get("code_challenge") ?? "");
  const method = String(form.get("code_challenge_method") ?? "");
  const state = String(form.get("state") ?? "");
  if (
    !retornoAceito(redirectUri) ||
    method !== "S256" ||
    challenge.length < 43 ||
    challenge.length > 128 ||
    state.length === 0 ||
    state.length > 512 ||
    clientId.length === 0 ||
    clientId.length > 512
  ) {
    redirect(voltar(form, "pedido"));
  }

  const user = await loadAuthUser();
  if (!user) redirect("/login");
  if (await mfaEmDivida()) redirect("/login/mfa");

  const org = await resolveActiveOrg(user);
  if (!org || ROLE_RANK[org.role] < ROLE_RANK.manager) {
    redirect(voltar(form, "papel"));
  }

  const conhecido = await clienteConhecido(clientId, redirectUri).catch(() => false);
  if (!conhecido) redirect(voltar(form, "cliente"));

  const code = await emitirCodigo({
    clientId,
    redirectUri,
    codeChallenge: challenge,
    userId: user.id,
    organizationId: org.orgId,
    role: org.role,
  });

  await audit({
    action: "mcp.oauth_autorizado",
    actorUserId: user.id,
    organizationId: org.orgId,
    metadata: { client_id: clientId },
  });

  const volta = new URL(redirectUri);
  volta.searchParams.set("code", code);
  volta.searchParams.set("state", state);
  volta.searchParams.set("iss", await origem());
  redirect(volta.toString());
}

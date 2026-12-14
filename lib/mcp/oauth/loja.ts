/**
 * O que o login do ChatGPT grava.
 *
 * O código e o refresh ficam só como hash. O acesso é um `api_tokens` comum,
 * da empresa de quem autorizou — o mesmo formato que a porta MCP já aceita.
 */
import { createHash, randomBytes } from "node:crypto";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import type { Role } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

import { CLIENTE_PUBLICO, documentoDoChatGpt, retornoAceito } from "./contrato";

const ACESSO_SEGUNDOS = 60 * 60;
const REFRESH_DIAS = 30;

export interface SessaoDoCodigo {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  userId: string;
  organizationId: string;
  role: Role;
}

async function documentoRemoto(clientId: string, redirectUri: string): Promise<boolean> {
  if (!retornoAceito(redirectUri)) return false;
  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || (url.hostname !== "chatgpt.com" && url.hostname !== "chat.openai.com")) {
    return false;
  }
  const resposta = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!resposta.ok) return false;
  const doc = (await resposta.json()) as { client_id?: unknown; redirect_uris?: unknown };
  return documentoDoChatGpt(clientId, redirectUri, doc);
}

export async function clienteConhecido(clientId: string, redirectUri: string): Promise<boolean> {
  if (clientId === CLIENTE_PUBLICO) return true;
  if (await documentoRemoto(clientId, redirectUri).catch(() => false)) return true;
  const { rows } = await getRequestPool().query<{ ok: boolean }>(
    `select true as ok
       from mcp_oauth_clients
      where client_id = $1 and $2 = any(redirect_uris)
      limit 1`,
    [clientId, redirectUri],
  );
  return Boolean(rows[0]);
}

export async function registrarCliente(nome: string, uris: string[]): Promise<string> {
  const id = `crm_${randomBytes(12).toString("hex")}`;
  await getRequestPool().query(
    `insert into mcp_oauth_clients (client_id, client_name, redirect_uris)
     values ($1, $2, $3)`,
    [id, nome.slice(0, 120), uris],
  );
  return id;
}

export async function emitirCodigo(input: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  userId: string;
  organizationId: string;
  role: Role;
}): Promise<string> {
  const code = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(code).digest();
  await getRequestPool().query(
    `insert into mcp_oauth_codes
       (code_hash, client_id, redirect_uri, code_challenge, user_id, organization_id, role, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7, now() + interval '5 minutes')`,
    [
      hash,
      input.clientId,
      input.redirectUri,
      input.codeChallenge,
      input.userId,
      input.organizationId,
      input.role,
    ],
  );
  return code;
}

export async function consumirCodigo(
  code: string,
  clientId: string,
  redirectUri: string,
): Promise<SessaoDoCodigo | null> {
  const hash = createHash("sha256").update(code).digest();
  const { rows } = await getRequestPool().query<{
    client_id: string;
    redirect_uri: string;
    code_challenge: string;
    user_id: string;
    organization_id: string;
    role: Role;
  }>(
    `update mcp_oauth_codes
        set used_at = now()
      where code_hash = $1
        and client_id = $2
        and redirect_uri = $3
        and used_at is null
        and expires_at > now()
      returning client_id, redirect_uri, code_challenge, user_id, organization_id, role`,
    [hash, clientId, redirectUri],
  );
  const linha = rows[0];
  if (!linha) return null;
  return {
    clientId: linha.client_id,
    redirectUri: linha.redirect_uri,
    codeChallenge: linha.code_challenge,
    userId: linha.user_id,
    organizationId: linha.organization_id,
    role: linha.role,
  };
}

export interface ParDeTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

async function gravarAcesso(input: {
  organizationId: string;
  userId: string;
  role: Role;
  clientId: string;
}): Promise<ParDeTokens> {
  const prefix = `dsk_gpt_${randomBytes(4).toString("hex")}`;
  const secret = randomBytes(32).toString("base64url");
  const accessToken = `${prefix}_${secret}`;
  const accessHash = createHash("sha256").update(accessToken).digest();
  const refreshToken = randomBytes(32).toString("base64url");
  const refreshHash = createHash("sha256").update(refreshToken).digest();
  const expiresAt = new Date(Date.now() + ACESSO_SEGUNDOS * 1000).toISOString();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("api_tokens")
    .insert({
      organization_id: input.organizationId,
      created_by: input.userId,
      name: "ChatGPT",
      prefix,
      token_hash: `\\x${accessHash.toString("hex")}`,
      scopes: ["mcp:read", `role:${input.role}`],
      expires_at: expiresAt,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error("oauth_token_insert_failed");
  }

  await getRequestPool().query(
    `insert into mcp_oauth_refresh
       (token_hash, api_token_id, client_id, organization_id, user_id, role, expires_at)
     values ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7::int))`,
    [refreshHash, data.id, input.clientId, input.organizationId, input.userId, input.role, REFRESH_DIAS],
  );

  return { accessToken, refreshToken, expiresIn: ACESSO_SEGUNDOS };
}

export async function emitirPar(input: {
  organizationId: string;
  userId: string;
  role: Role;
  clientId: string;
}): Promise<ParDeTokens> {
  return gravarAcesso(input);
}

export async function girarRefresh(
  refreshToken: string,
  clientId: string,
): Promise<ParDeTokens | null> {
  const hash = createHash("sha256").update(refreshToken).digest();
  const { rows } = await getRequestPool().query<{
    api_token_id: string;
    client_id: string;
    organization_id: string;
    user_id: string;
    role: Role;
  }>(
    `update mcp_oauth_refresh
        set revoked_at = now()
      where token_hash = $1
        and client_id = $2
        and revoked_at is null
        and expires_at > now()
      returning api_token_id, client_id, organization_id, user_id, role`,
    [hash, clientId],
  );
  const linha = rows[0];
  if (!linha) return null;
  await createAdminClient()
    .from("api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", linha.api_token_id);
  return gravarAcesso({
    organizationId: linha.organization_id,
    userId: linha.user_id,
    role: linha.role,
    clientId: linha.client_id,
  });
}

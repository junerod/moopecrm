/**
 * A locadora pede um tenant pronto. O CRM cria organização, dono, funis
 * e a chave mop_ — e devolve o plaintext uma vez, para a locadora gravar.
 *
 * Sem colar chave à mão. WhatsApp ainda é o operador (QR).
 */
import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { provisionarDonoDoTenant } from "@/lib/admin/provisionar-dono-do-tenant";
import { env } from "@/lib/env";
import { gerarChaveDeEntrada, gerarSegredoDeSaida } from "@/lib/moope/chave";
import { garantirAgenteAtendimentoLocadora } from "@/lib/moope/agente-atendimento-locadora";
import { aplicarReadyModel } from "@/lib/ready-models/aplicar";
import { resolverDefinition } from "@/lib/ready-models/catalogo";
import { encryptWebhookSecret } from "@/lib/webhooks/secrets";

export const PISO_DO_SEGREDO_DE_PROVISION = 16;

/**
 * Senha que a pessoa digitou na locadora. Vazio ou curto não vira senha
 * padrão: reabrir o tenant (preparar atendimento) não pode trocar o login.
 */
export function senhaQueODonoEscolheu(ownerPassword: string | null | undefined): string | null {
  const s = ownerPassword?.trim() ?? "";
  return s.length >= 8 && s.length <= 72 ? s : null;
}

export type PedidoDeProvisionamento = {
  partner_tenant_id: string;
  display_name: string;
  owner_email: string;
  /** Senha escolhida na locadora. Sem isto, cai na senha inicial. Conta já existente não é resetada. */
  owner_password?: string | null;
  partner_webhook_url?: string | null;
  partner_api_url?: string | null;
  rotate_keys?: boolean;
};

export type ResultadoDeProvisionamento = {
  organization_id: string;
  slug: string;
  display_name: string;
  public_url: string;
  inbound_key_prefix: string;
  inbound_key?: string;
  outbound_secret?: string;
  criado_agora: boolean;
  chaves_novas: boolean;
  owner_novo: boolean;
  senha_inicial_definida: boolean;
  proximo: string;
  agente?: {
    ok: boolean;
    status?: string;
    origem?: string;
    motivo?: string;
  };
};

const PROXIMO =
  "Parear o WhatsApp em Canais → Conexões. Sem o número, o Inbox fica pronto e o disparo não sai.";

async function comAgente(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  base: ResultadoDeProvisionamento,
): Promise<ResultadoDeProvisionamento> {
  try {
    const r = await garantirAgenteAtendimentoLocadora(admin, orgId, userId);
    return {
      ...base,
      agente: { ok: r.ok, status: r.status, origem: r.origem, motivo: r.motivo },
    };
  } catch {
    return { ...base, agente: { ok: false, status: "ausente", motivo: "falha_ao_criar" } };
  }
}

export function slugDoTenantParceiro(partnerTenantId: string): string {
  const limpo = partnerTenantId.replace(/[^a-zA-Z0-9]+/g, "").slice(0, 20);
  return `loc-${limpo || "x"}`.toLowerCase();
}

/**
 * Ligar agora manda a URL da tela. Página de painel não é a API.
 * A origem continua valendo: o GET usa caminho absoluto.
 */
export function urlDeLeituraDoProvision(url: string | null | undefined): string | null {
  const bruto = url?.trim();
  if (!bruto) return null;
  try {
    const u = new URL(bruto);
    if (u.pathname === "/" || u.pathname === "/dashboard" || u.pathname.startsWith("/dashboard/")) {
      return u.origin;
    }
    return bruto.replace(/\/+$/, "");
  } catch {
    return bruto.replace(/\/+$/, "");
  }
}

/**
 * Conexão locadora já existente, ainda sem o id do parceiro.
 * Uma só: o Ligar agora reabre essa empresa. Duas ou nenhuma: não chuta.
 */
export function orfaParaReabrir(
  conexoesDoDono: Array<{ organization_id: string; partner_tenant_id: string | null; status: string }>,
): string | null {
  const ids = [
    ...new Set(
      conexoesDoDono
        .filter((c) => c.status === "active" && (c.partner_tenant_id == null || c.partner_tenant_id === ""))
        .map((c) => c.organization_id),
    ),
  ];
  const unica = ids[0];
  return ids.length === 1 && unica ? unica : null;
}

export function provisionSecretBate(recebido: string | null, esperado: string): boolean {
  if (!esperado || esperado.length < PISO_DO_SEGREDO_DE_PROVISION) return false;
  if (!recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function urlPublica(): string {
  return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
}

export async function provisionarTenantLocadora(
  admin: SupabaseClient,
  pedido: PedidoDeProvisionamento,
): Promise<ResultadoDeProvisionamento> {
  const partnerTenantId = pedido.partner_tenant_id.trim();
  const ja = await acharPorParceiro(admin, partnerTenantId);
  if (ja) {
    return reabrir(admin, ja, pedido);
  }
  const orfa = await acharOrfaDoDono(admin, pedido.owner_email);
  if (orfa) {
    await amarrarOrfa(admin, orfa, pedido);
    return reabrir(admin, orfa, { ...pedido, rotate_keys: true });
  }
  return nascer(admin, pedido, partnerTenantId);
}

async function acharOrfaDoDono(
  admin: SupabaseClient,
  email: string,
): Promise<Awaited<ReturnType<typeof acharPorParceiro>>> {
  const alvo = email.trim().toLowerCase();
  if (!alvo) return null;
  let userId: string | null = null;
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null;
    const achado = data.users.find((u) => u.email?.trim().toLowerCase() === alvo);
    if (achado) {
      userId = achado.id;
      break;
    }
    if (data.users.length < 200) break;
  }
  if (!userId) return null;
  const { data: membros } = await admin
    .from("user_organizations")
    .select("organization_id")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .not("accepted_at", "is", null);
  const orgIds = (membros ?? []).map((m) => (m as { organization_id: string }).organization_id);
  if (orgIds.length === 0) return null;
  const { data: conexoes } = await admin
    .from("moope_connections")
    .select("id, organization_id, partner_tenant_id, status, kind, inbound_key_prefix")
    .in("organization_id", orgIds)
    .eq("kind", "locadora")
    .eq("status", "active");
  const linhas = (conexoes ?? []) as Array<{
    id: string;
    organization_id: string;
    partner_tenant_id: string | null;
    status: string;
    inbound_key_prefix: string | null;
  }>;
  const orgId = orfaParaReabrir(linhas);
  if (!orgId) return null;
  const conn = linhas.find((c) => c.organization_id === orgId);
  if (!conn) return null;
  const { data: org } = await admin
    .from("organizations")
    .select("id, slug, display_name")
    .eq("id", orgId)
    .maybeSingle();
  if (!org) return null;
  return {
    organization_id: orgId,
    slug: String((org as { slug: string }).slug),
    display_name: String((org as { display_name: string }).display_name),
    connection_id: conn.id,
    inbound_key_prefix: conn.inbound_key_prefix,
  };
}

async function amarrarOrfa(
  admin: SupabaseClient,
  orfa: NonNullable<Awaited<ReturnType<typeof acharPorParceiro>>>,
  pedido: PedidoDeProvisionamento,
): Promise<void> {
  if (!orfa.connection_id) return;
  const patch: Record<string, string> = { partner_tenant_id: pedido.partner_tenant_id.trim() };
  const webhook = pedido.partner_webhook_url?.trim();
  const api = urlDeLeituraDoProvision(pedido.partner_api_url);
  if (webhook) patch.partner_webhook_url = webhook;
  if (api) patch.partner_api_url = api;
  const { error } = await admin
    .from("moope_connections")
    .update(patch as never)
    .eq("id", orfa.connection_id)
    .eq("organization_id", orfa.organization_id);
  if (error) throw new Error(error.message);
}

async function acharPorParceiro(
  admin: SupabaseClient,
  partnerTenantId: string,
): Promise<{
  organization_id: string;
  slug: string;
  display_name: string;
  connection_id: string | null;
  inbound_key_prefix: string | null;
} | null> {
  const { data: conn } = await admin
    .from("moope_connections")
    .select("id, organization_id, inbound_key_prefix")
    .eq("partner_tenant_id", partnerTenantId)
    .maybeSingle();
  if (conn) {
    const { data: org } = await admin
      .from("organizations")
      .select("id, slug, display_name")
      .eq("id", (conn as { organization_id: string }).organization_id)
      .maybeSingle();
    if (!org) return null;
    return {
      organization_id: (org as { id: string }).id,
      slug: String((org as { slug: string }).slug),
      display_name: String((org as { display_name: string }).display_name),
      connection_id: (conn as { id: string }).id,
      inbound_key_prefix: String((conn as { inbound_key_prefix: string }).inbound_key_prefix),
    };
  }

  const slug = slugDoTenantParceiro(partnerTenantId);
  const { data: porSlug } = await admin
    .from("organizations")
    .select("id, slug, display_name")
    .eq("slug", slug)
    .maybeSingle();
  if (!porSlug) return null;
  const { data: connDaOrg } = await admin
    .from("moope_connections")
    .select("id, inbound_key_prefix")
    .eq("organization_id", (porSlug as { id: string }).id)
    .maybeSingle();
  return {
    organization_id: (porSlug as { id: string }).id,
    slug: String((porSlug as { slug: string }).slug),
    display_name: String((porSlug as { display_name: string }).display_name),
    connection_id: connDaOrg ? (connDaOrg as { id: string }).id : null,
    inbound_key_prefix: connDaOrg
      ? String((connDaOrg as { inbound_key_prefix: string }).inbound_key_prefix)
      : null,
  };
}

async function reabrir(
  admin: SupabaseClient,
  ja: NonNullable<Awaited<ReturnType<typeof acharPorParceiro>>>,
  pedido: PedidoDeProvisionamento,
): Promise<ResultadoDeProvisionamento> {
  const dono = await garantirDonoEPerfil(admin, ja.organization_id, pedido);
  if (!ja.connection_id) {
    const chaves = await gravarConexao(admin, {
      organizationId: ja.organization_id,
      partnerTenantId: pedido.partner_tenant_id.trim(),
      webhook: pedido.partner_webhook_url,
      apiUrl: pedido.partner_api_url,
      userId: null,
    });
    return comAgente(admin, ja.organization_id, dono.userId, {
      organization_id: ja.organization_id,
      slug: ja.slug,
      display_name: ja.display_name,
      public_url: urlPublica(),
      inbound_key_prefix: chaves.prefix,
      inbound_key: chaves.plaintext,
      outbound_secret: chaves.saida,
      criado_agora: false,
      chaves_novas: true,
      owner_novo: dono.criadoAgora,
      senha_inicial_definida: dono.senhaDefinidaAqui,
      proximo: PROXIMO,
    });
  }

  if (pedido.rotate_keys) {
    const chaves = await rotacionarConexao(admin, ja.connection_id, ja.organization_id);
    return comAgente(admin, ja.organization_id, dono.userId, {
      organization_id: ja.organization_id,
      slug: ja.slug,
      display_name: ja.display_name,
      public_url: urlPublica(),
      inbound_key_prefix: chaves.prefix,
      inbound_key: chaves.plaintext,
      outbound_secret: chaves.saida,
      criado_agora: false,
      chaves_novas: true,
      owner_novo: dono.criadoAgora,
      senha_inicial_definida: dono.senhaDefinidaAqui,
      proximo: PROXIMO,
    });
  }

  return comAgente(admin, ja.organization_id, dono.userId, {
    organization_id: ja.organization_id,
    slug: ja.slug,
    display_name: ja.display_name,
    public_url: urlPublica(),
    inbound_key_prefix: ja.inbound_key_prefix ?? "",
    criado_agora: false,
    chaves_novas: false,
    owner_novo: dono.criadoAgora,
    senha_inicial_definida: dono.senhaDefinidaAqui,
    proximo: PROXIMO,
  });
}

async function nascer(
  admin: SupabaseClient,
  pedido: PedidoDeProvisionamento,
  partnerTenantId: string,
): Promise<ResultadoDeProvisionamento> {
  const slug = await slugLivre(admin, slugDoTenantParceiro(partnerTenantId));
  const { data: org, error } = await admin
    .from("organizations")
    .insert({
      display_name: pedido.display_name.trim(),
      legal_name: pedido.display_name.trim(),
      slug,
      status: "active",
      onboarded_at: new Date().toISOString(),
      settings: {
        plan: "standard",
        moope: { partner_tenant_id: partnerTenantId },
        ai_mode: "off",
      },
    })
    .select("id, slug, display_name")
    .single();
  if (error || !org) {
    throw new Error(error?.message ?? "não criei a organização");
  }

  const orgId = (org as { id: string }).id;
  const dono = await garantirDonoEPerfil(admin, orgId, pedido);

  const chaves = await gravarConexao(admin, {
    organizationId: orgId,
    partnerTenantId,
    webhook: pedido.partner_webhook_url,
    apiUrl: pedido.partner_api_url,
    userId: null,
  });

  return comAgente(admin, orgId, dono.userId, {
    organization_id: orgId,
    slug: String((org as { slug: string }).slug),
    display_name: String((org as { display_name: string }).display_name),
    public_url: urlPublica(),
    inbound_key_prefix: chaves.prefix,
    inbound_key: chaves.plaintext,
    outbound_secret: chaves.saida,
    criado_agora: true,
    chaves_novas: true,
    owner_novo: dono.criadoAgora,
    senha_inicial_definida: dono.senhaDefinidaAqui,
    proximo: PROXIMO,
  });
}

async function garantirDonoEPerfil(
  admin: SupabaseClient,
  orgId: string,
  pedido: PedidoDeProvisionamento,
): Promise<{ criadoAgora: boolean; senhaDefinidaAqui: boolean; userId: string }> {
  const senhaPedida = senhaQueODonoEscolheu(pedido.owner_password);
  const dono = await provisionarDonoDoTenant(admin, {
    orgId,
    orgName: pedido.display_name.trim(),
    email: pedido.owner_email,
    ...(senhaPedida ? { senha: senhaPedida, senhaEscolhida: true } : {}),
  });
  try {
    const definition = resolverDefinition("locacao", "veiculos");
    if (!definition) throw new Error("ready model locacao ausente");
    await aplicarReadyModel(admin, orgId, definition, {
      followup: false,
      actorUserId: dono.userId,
    });
  } catch {
    // Funil padrão ainda não nasceu (gatilho atrasado) — o dono aplica
    // em Configurações › Perfil. A conexão e o login já valem.
  }
  await admin
    .from("organizations")
    .update({
      onboarded_at: new Date().toISOString(),
      display_name: pedido.display_name.trim(),
    } as never)
    .eq("id", orgId)
    .is("onboarded_at", null);
  return { criadoAgora: dono.criadoAgora, senhaDefinidaAqui: dono.senhaDefinidaAqui, userId: dono.userId };
}

async function slugLivre(admin: SupabaseClient, base: string): Promise<string> {
  const { data } = await admin.from("organizations").select("id").eq("slug", base).maybeSingle();
  if (!data) return base;
  const sufixo = Math.random().toString(36).slice(2, 6);
  return `${base.slice(0, 35)}-${sufixo}`;
}

async function gravarConexao(
  admin: SupabaseClient,
  args: {
    organizationId: string;
    partnerTenantId: string;
    webhook?: string | null;
    apiUrl?: string | null;
    userId: string | null;
  },
): Promise<{ plaintext: string; prefix: string; saida: string }> {
  const entrada = gerarChaveDeEntrada();
  const saida = gerarSegredoDeSaida();
  const enc = await encryptWebhookSecret(admin, saida);
  if (!enc) {
    throw new Error("cifra_indisponivel");
  }
  const webhook = args.webhook && args.webhook.length > 0 ? args.webhook : null;
  const apiUrl = urlDeLeituraDoProvision(args.apiUrl);
  const { error } = await admin.from("moope_connections").insert({
    organization_id: args.organizationId,
    kind: "locadora",
    partner_webhook_url: webhook,
    partner_api_url: apiUrl,
    partner_tenant_id: args.partnerTenantId,
    inbound_key_prefix: entrada.prefix,
    inbound_key_hash: entrada.hash,
    outbound_secret_enc: enc,
    status: "active",
    created_by_user_id: args.userId,
  } as never);
  if (error) throw new Error(error.message);
  return { plaintext: entrada.plaintext, prefix: entrada.prefix, saida };
}

async function rotacionarConexao(
  admin: SupabaseClient,
  connectionId: string,
  organizationId: string,
): Promise<{ plaintext: string; prefix: string; saida: string }> {
  const entrada = gerarChaveDeEntrada();
  const saida = gerarSegredoDeSaida();
  const enc = await encryptWebhookSecret(admin, saida);
  if (!enc) throw new Error("cifra_indisponivel");
  const { error } = await admin
    .from("moope_connections")
    .update({
      inbound_key_prefix: entrada.prefix,
      inbound_key_hash: entrada.hash,
      outbound_secret_enc: enc,
    } as never)
    .eq("id", connectionId)
    .eq("organization_id", organizationId);
  if (error) throw new Error(error.message);
  return { plaintext: entrada.plaintext, prefix: entrada.prefix, saida };
}

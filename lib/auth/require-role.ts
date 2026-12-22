/**
 * Helper ÚNICO de autorização por role nas rotas /api/v1 (spec 13 §4 — G2-01).
 *
 * Resolve o role efetivo do usuário na org ativa e nega com 403 padronizado
 * (`fail("forbidden_role", ...)`). Nenhuma rota deve reimplementar a checagem
 * na mão (comparação com ROLE_RANK direto em rota é proibida — anti-padrão
 * "matriz advisória").
 *
 * Fluxo:
 *  1. `loadAuthUser()` — valida o JWT via `supabase.auth.getUser()` (nunca
 *     `getSession()`); 401 se não autenticado.
 *  2. `resolveActiveOrg()` — org ativa de fonte confiável (cookie validado
 *     contra memberships), NUNCA do body; 403 `forbidden_tenant` se ausente.
 *  3. Sessão de impersonate de platform admin nesta org → papel admin.
 *     Sem membership o banco devolveria vazio e toda mutação cairia em 403.
 *     Não atravessa para outra org. Quem tem fator de MFA continua tendo
 *     de prová-lo nesta sessão.
 *  4. Fora do impersonate: `rpc fn_user_role_in_org(org)` — role efetivo
 *     direto do banco; falha fechada se a membership foi revogada.
 *  5. Rank insuficiente → audit `authz.denied` (fire-and-forget) + 403.
 */
import type { NextResponse } from "next/server";

import { fail, type ApiError } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { moduloDoResource, podeOperarModulo, podeVerModulo, type ModuloDeAcesso } from "@/lib/auth/acesso";
import { ehConcessao, type Concessao } from "@/lib/auth/concessoes";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadAuthUser, mfaEmDivida, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK, type ActiveOrg, type AuthUser, type Role } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export type RoleCheck =
  | { ok: true; user: AuthUser; org: ActiveOrg }
  | { ok: false; response: NextResponse<ApiError> };

interface RequireRoleOpts {
  /** Correlaciona a resposta e o audit com o X-Request-Id da rota. */
  requestId?: string;
  /** resource_type gravado no audit `authz.denied` (ex.: "api_tokens"). */
  resource?: string;
  /** Platform admin (role transversal) bypassa o rank do tenant. */
  allowPlatformAdmin?: boolean;
  /**
   * Override da org onde o role é resolvido (default: org ativa do cookie).
   * Use quando a autorização é sobre a org do RECURSO (ex.: LGPD anonymize —
   * admin na org do CONTATO), resolvida de fonte confiável (query RLS-scoped),
   * NUNCA do body. O role vem de `fn_user_role_in_org(p_org)` nessa org.
   */
  organizationId?: string;
  /** Módulo desta rota. Sem isto, só o papel decide — o comportamento de hoje. */
  modulo?: ModuloDeAcesso;
  /** consulta = pode ler. opera = pode gravar. Default: consulta. */
  nivel?: "consulta" | "opera";
  /** Papel curto passa se esta concessão estiver marcada para a pessoa. */
  concessao?: Concessao;
}

/**
 * Gate de rota: `const authz = await requireRole("manager", { requestId });`
 * `if (!authz.ok) return authz.response;`
 */
export async function requireRole(min: Role, opts: RequireRoleOpts = {}): Promise<RoleCheck> {
  const { requestId, resource, allowPlatformAdmin = false, organizationId, concessao } = opts;
  const modulo = opts.modulo ?? (resource ? moduloDoResource(resource) ?? undefined : undefined);
  const nivel = opts.nivel ?? (modulo ? "consulta" : undefined);

  const user = await loadAuthUser();
  if (!user) {
    return { ok: false, response: fail("unauthenticated", "Auth required.", 401, { requestId }) };
  }

  let org: ActiveOrg | null;
  if (organizationId) {
    const ativa = await resolveActiveOrg(user);
    const noSuporte =
      user.is_platform_admin && ativa?.impersonating === true && ativa.orgId === organizationId;
    const membership = user.organizations.find((o) => o.organization_id === organizationId);
    org = membership
      ? {
          orgId: membership.organization_id,
          name: membership.organization_name,
          role: noSuporte ? "admin" : membership.role,
          ...(noSuporte ? { impersonating: true as const } : {}),
        }
      : noSuporte
        ? {
            orgId: organizationId,
            name: ativa?.name ?? "—",
            role: "admin",
            impersonating: true,
          }
        : allowPlatformAdmin && user.is_platform_admin
          ? { orgId: organizationId, name: "—", role: "viewer" }
          : null;
  } else {
    org = await resolveActiveOrg(user);
  }
  if (!org) {
    return {
      ok: false,
      response: fail("forbidden_tenant", "Sem organização ativa.", 403, { requestId }),
    };
  }

  if (allowPlatformAdmin && user.is_platform_admin) {
    return { ok: true, user, org };
  }

  const barrado = await barrarModulo(user, org, modulo, nivel, requestId, resource);
  if (barrado) return barrado;

  // Impersonate já escolheu esta empresa e concedeu admin (escolherOrgAtiva).
  // Sem este ramo, fn_user_role_in_org devolve vazio — o superadmin não é
  // membro — e toda mutação (apagar documento, por exemplo) cai em 403.
  // Não vale para outra org passada em organizationId: suporte numa empresa
  // não abre a porta da vizinha. MFA continua: quem tem fator prova na sessão.
  const impersonandoEstaOrg =
    user.is_platform_admin &&
    org.impersonating === true &&
    (!organizationId || organizationId === org.orgId);
  if (impersonandoEstaOrg) {
    if (await mfaEmDivida()) {
      void audit({
        action: "authz.denied",
        actorUserId: user.id,
        organizationId: org.orgId,
        resourceType: resource ?? null,
        requestId,
        metadata: { reason: "mfa_required", effective_role: "admin", via: "impersonate" },
      });
      return {
        ok: false,
        response: fail(
          "mfa_required",
          "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.",
          403,
          { requestId },
        ),
      };
    }
    return { ok: true, user, org: { ...org, role: "admin", impersonating: true } };
  }

  // Role efetivo do banco (não do snapshot do cookie/membership em memória).
  const supabase = await createClient();
  const { data: effectiveRole, error } = await supabase.rpc("fn_user_role_in_org", {
    p_org: org.orgId,
  });
  if (error) {
    return { ok: false, response: fail("internal_error", error.message, 500, { requestId }) };
  }

  const rank = effectiveRole ? (ROLE_RANK[effectiveRole as Role] ?? 0) : 0;

  // MFA como política de SESSÃO, não só de cadastro.
  //
  // O gate de MFA vivia em `app/app/layout.tsx`, e layout não roda em rota de
  // API: uma sessão `aal1` de admin com TOTP cadastrado chamava direto as 33
  // rotas gateadas por `requireRole("admin")` — criar token de API (plaintext
  // mostrado uma vez), convidar membro, LGPD anonymize, publicar agente,
  // credenciais. Pior, o layout perguntava a coisa errada: `isMfaEnrolled()` é
  // "tem fator", não "provou o fator agora".
  //
  // Fica DEPOIS do rank e ANTES do retorno de sucesso, de propósito: quem não
  // tem papel suficiente continua levando 403 por falta de papel, sem que a
  // resposta revele o estado de MFA de quem nem chegaria lá.
  if (rank >= ROLE_RANK[min] && (await mfaEmDivida())) {
    void audit({
      action: "authz.denied",
      actorUserId: user.id,
      organizationId: org.orgId,
      resourceType: resource ?? null,
      requestId,
      metadata: { reason: "mfa_required", effective_role: effectiveRole ?? null },
    });
    return {
      ok: false,
      response: fail(
        "mfa_required",
        "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.",
        403,
        { requestId },
      ),
    };
  }

  const porta = resource ? ESCRITA_DELEGAVEL[resource] : undefined;
  if (porta && min === porta.min && (await assistentesDesligados(supabase, org.orgId))) {
    return {
      ok: false,
      response: fail(
        "modulo_indisponivel",
        "Esta empresa não tem assistentes liberados. Quem administra a instalação liga isso na ficha do tenant.",
        403,
        { requestId },
      ),
    };
  }

  if (rank < ROLE_RANK[min]) {
    if (modulo && (await moduloAbreSemOPapel(user, org, modulo, nivel))) {
      if (await mfaEmDivida()) {
        return {
          ok: false,
          response: fail(
            "mfa_required",
            "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.",
            403,
            { requestId },
          ),
        };
      }
      return { ok: true, user, org: { ...org, role: effectiveRole as Role } };
    }
    if (porta && min === porta.min && (await temConcessao(supabase, org.orgId, user.id, porta.concessao))) {
      if (await mfaEmDivida()) {
        return {
          ok: false,
          response: fail(
            "mfa_required",
            "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.",
            403,
            { requestId },
          ),
        };
      }
      return { ok: true, user, org: { ...org, role: effectiveRole as Role } };
    }
    if (concessao && (await temConcessao(supabase, org.orgId, user.id, concessao))) {
      if (await mfaEmDivida()) {
        return {
          ok: false,
          response: fail(
            "mfa_required",
            "Esta sessão precisa da verificação em duas etapas. Entre novamente com o código do aplicativo.",
            403,
            { requestId },
          ),
        };
      }
      return { ok: true, user, org: { ...org, role: effectiveRole as Role } };
    }
    // Fire-and-forget: falha de audit alerta, não bloqueia o 403.
    void audit({
      action: "authz.denied",
      actorUserId: user.id,
      organizationId: org.orgId,
      resourceType: resource ?? null,
      requestId,
      metadata: { required_role: min, effective_role: effectiveRole ?? null },
    });
    return {
      ok: false,
      response: fail("forbidden_role", `Permissão insuficiente. Requer role >= ${min}.`, 403, {
        requestId,
      }),
    };
  }

  return { ok: true, user, org: { ...org, role: effectiveRole as Role } };
}

/**
 * Escrita de assistente e de bot. O papel continua abrindo a porta.
 * A concessão abre a mesma porta para quem o admin da empresa marcou,
 * e só se o superadmin deixou assistentes ligados nesta organização.
 * Credencial não está neste mapa.
 */
const ESCRITA_DELEGAVEL: Record<string, { min: Role; concessao: Concessao }> = {
  ai_agents: { min: "admin", concessao: "ai.agents.manage" },
  followup_flows: { min: "manager", concessao: "ai.bots.manage" },
};

async function assistentesDesligados(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orgId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("organizations")
    .select("assistentes_habilitados")
    .eq("id", orgId)
    .maybeSingle();
  if (error || !data) return false;
  return data.assistentes_habilitados === false;
}

async function temConcessao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orgId: string,
  userId: string,
  concessao: Concessao,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("member_grants")
    .select("capability")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .eq("capability", concessao)
    .maybeSingle();
  if (error || !data) return false;
  return ehConcessao(data.capability) && data.capability === concessao;
}

async function barrarModulo(
  user: AuthUser,
  org: ActiveOrg,
  modulo: ModuloDeAcesso | undefined,
  nivel: "consulta" | "opera" | undefined,
  requestId: string | undefined,
  resource: string | undefined,
): Promise<RoleCheck | null> {
  if (!modulo) return null;
  if (user.is_platform_admin && org.impersonating) return null;
  const retrato = await lerAcesso(createAdminClient(), org.orgId, user.id);
  const papel = org.role;
  const ve = podeVerModulo(retrato, modulo, { role: papel, minRole: "viewer" });
  const opera = podeOperarModulo(retrato, modulo);
  const falta = !ve || (nivel === "opera" && !opera);
  if (!falta) return null;
  void audit({
    action: "authz.denied",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: resource ?? null,
    requestId,
    metadata: { reason: "modulo", modulo, nivel: nivel ?? "consulta" },
  });
  return {
    ok: false,
    response: fail(
      "modulo_indisponivel",
      nivel === "opera"
        ? "Você pode consultar isto, mas não alterar."
        : "Este módulo não está liberado para você.",
      403,
      { requestId },
    ),
  };
}

async function moduloAbreSemOPapel(
  user: AuthUser,
  org: ActiveOrg,
  modulo: ModuloDeAcesso,
  nivel: "consulta" | "opera" | undefined,
): Promise<boolean> {
  const retrato = await lerAcesso(createAdminClient(), org.orgId, user.id);
  if (!retrato.personalizado || retrato.responsavel) return false;
  if (!podeVerModulo(retrato, modulo, { role: org.role, minRole: "viewer" })) return false;
  if (nivel === "opera" && !podeOperarModulo(retrato, modulo)) return false;
  return true;
}

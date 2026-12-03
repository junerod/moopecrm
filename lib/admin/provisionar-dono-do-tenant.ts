/**
 * Cria (ou reusa) o dono de um tenant e manda o e-mail de entrada.
 *
 * Senha nova só entra em usuário que ainda não logou. Quem já entrou
 * continua com a senha dele. Senha que a própria pessoa escolheu não
 * pede troca no primeiro acesso e não vai no e-mail.
 */
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import { sendEmail } from "@/lib/email/resend";
import { buildBoasVindasDoTenant } from "@/lib/email/templates/boas-vindas-tenant";
import { marcaDaSaida } from "@/lib/branding/saida";

export type DonoProvisionado = {
  userId: string;
  email: string;
  criadoAgora: boolean;
  senhaDefinidaAqui: boolean;
  emailEnviado: boolean;
  definirSenhaUrl: string | null;
};

type UsuarioExistente = {
  id: string;
  last_sign_in_at: string | null;
  app_metadata: Record<string, unknown>;
};

async function acharUsuarioPorEmail(
  admin: SupabaseClient,
  email: string,
): Promise<UsuarioExistente | null> {
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`listar usuários: ${error.message}`);
    const achado = data.users.find((u) => u.email?.trim().toLowerCase() === email);
    if (achado) {
      return {
        id: achado.id,
        last_sign_in_at: achado.last_sign_in_at ?? null,
        app_metadata:
          achado.app_metadata && typeof achado.app_metadata === "object"
            ? (achado.app_metadata as Record<string, unknown>)
            : {},
      };
    }
    if (data.users.length < 200) return null;
  }
  return null;
}

async function garantirMembroAdmin(
  admin: SupabaseClient,
  userId: string,
  orgId: string,
): Promise<void> {
  const { data: existing } = await admin
    .from("user_organizations")
    .select("user_id")
    .eq("user_id", userId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (existing) {
    await admin
      .from("user_organizations")
      .update({ role: "admin", revoked_at: null, accepted_at: new Date().toISOString() } as never)
      .eq("user_id", userId)
      .eq("organization_id", orgId);
    return;
  }
  const { error } = await admin.from("user_organizations").insert({
    user_id: userId,
    organization_id: orgId,
    role: "admin",
    accepted_at: new Date().toISOString(),
  } as never);
  if (error) throw new Error(`associar dono: ${error.message}`);
}

export async function provisionarDonoDoTenant(
  admin: SupabaseClient,
  args: {
    orgId: string;
    orgName: string;
    email: string;
    senha?: string | null;
    /**
     * A própria pessoa escolheu esta senha (confirmação na locadora).
     * Entra com ela. Não força troca e o e-mail não repete o segredo.
     * Senha que um administrador digitou continua provisória.
     */
    senhaEscolhida?: boolean;
  },
): Promise<DonoProvisionado> {
  const email = args.email.trim().toLowerCase();
  const senhaNova = args.senha?.trim() ?? "";
  const senhaEscolhida = args.senhaEscolhida === true && senhaNova.length >= 8;
  const jaTinha = await acharUsuarioPorEmail(admin, email);

  let userId: string;
  let criadoAgora = false;
  let senhaDefinidaAqui = false;
  let definirSenhaUrl: string | null = null;

  if (jaTinha) {
    userId = jaTinha.id;
    // Cadastrou e nunca entrou (link de e-mail que não chegou, ou a locadora
    // pediu de novo). A senha que está chegando agora é a que a pessoa vai usar.
    // Quem já entrou alguma vez não tem a senha trocada por este caminho.
    if (!jaTinha.last_sign_in_at && senhaNova.length >= 8) {
      const { error } = await admin.auth.admin.updateUserById(userId, {
        password: senhaNova,
        email_confirm: true,
        app_metadata: { ...jaTinha.app_metadata, must_change_password: !senhaEscolhida },
      });
      if (error) throw new Error(`liberar conta que nunca entrou: ${error.message}`);
      senhaDefinidaAqui = true;
    } else if (senhaEscolhida && jaTinha.app_metadata.must_change_password === true) {
      // Trava antiga: a senha que a pessoa escolheu tinha sido marcada como provisória.
      const { error } = await admin.auth.admin.updateUserById(userId, {
        app_metadata: { ...jaTinha.app_metadata, must_change_password: false },
      });
      if (error) throw new Error(`liberar senha escolhida: ${error.message}`);
    }
  } else {
    const senha = senhaNova.length >= 8 ? senhaNova : randomBytes(24).toString("base64url");
    const senhaFoiDefinida = senhaNova.length >= 8;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { full_name: args.orgName },
      app_metadata: senhaFoiDefinida && !senhaEscolhida ? { must_change_password: true } : {},
    });
    if (error || !data.user) throw new Error(`criar dono: ${error?.message ?? "sem usuário"}`);
    userId = data.user.id;
    criadoAgora = true;
    senhaDefinidaAqui = senhaFoiDefinida;
    if (!senhaDefinidaAqui) {
      const { data: link, error: erroLink } = await admin.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo: `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/auth/confirm?type=recovery` },
      });
      if (erroLink) throw new Error(`link de senha: ${erroLink.message}`);
      definirSenhaUrl = link.properties?.action_link ?? null;
    }
  }

  await garantirMembroAdmin(admin, userId, args.orgId);

  const mudouAcesso = criadoAgora || senhaDefinidaAqui || definirSenhaUrl !== null;
  if (!mudouAcesso) {
    return {
      userId,
      email,
      criadoAgora,
      senhaDefinidaAqui,
      emailEnviado: false,
      definirSenhaUrl: null,
    };
  }

  const marca = await marcaDaSaida(args.orgId);
  const loginUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/login`;
  const { subject, html, text } = buildBoasVindasDoTenant({
    orgName: args.orgName,
    loginUrl,
    senha: senhaDefinidaAqui && !senhaEscolhida ? senhaNova : undefined,
    senhaEscolhida: senhaEscolhida && senhaDefinidaAqui,
    definirSenhaUrl: definirSenhaUrl ?? undefined,
    marca,
  });
  const envio = await sendEmail({ to: email, subject, html, text, fromName: marca.nome });

  return {
    userId,
    email,
    criadoAgora,
    senhaDefinidaAqui,
    emailEnviado: envio.ok,
    definirSenhaUrl: envio.ok ? null : definirSenhaUrl,
  };
}

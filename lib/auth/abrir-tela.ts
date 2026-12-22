import { redirect } from "next/navigation";

import {
  podeAbrirPeloAcesso,
  podeOperarNaPratica,
  type ModuloDeAcesso,
} from "@/lib/auth/acesso";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { loadAuthUser, resolveActiveOrg } from "@/lib/auth/server";
import type { Role } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

async function retratoDaSessao() {
  const user = await loadAuthUser();
  if (!user) redirect("/login");
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/403");
  const acesso = await lerAcesso(createAdminClient(), org.orgId, user.id);
  return { user, org, acesso };
}

/** A tela do módulo abre para esta sessão. Sem recorte, o papel mínimo continua. */
export async function exigeVerModulo(modulo: ModuloDeAcesso, minRole: Role): Promise<void> {
  const { user, org, acesso } = await retratoDaSessao();
  if (
    !podeAbrirPeloAcesso(acesso, modulo, {
      platformAdmin: user.is_platform_admin,
      role: org.role,
      minRole,
    })
  ) {
    redirect("/403");
  }
}

/** Esta sessão grava no módulo. Sem recorte, o papel mínimo continua. */
export async function sessaoOperaModulo(modulo: ModuloDeAcesso, minRole: Role): Promise<boolean> {
  const user = await loadAuthUser();
  if (!user) return false;
  const org = await resolveActiveOrg(user);
  if (!org) return false;
  const acesso = await lerAcesso(createAdminClient(), org.orgId, user.id);
  return podeOperarNaPratica(acesso, modulo, {
    platformAdmin: user.is_platform_admin,
    role: org.role,
    minRole,
  });
}

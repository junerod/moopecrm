import { IMPERSONATE_COOKIE_NAME } from "@/lib/impersonate/cookie";

/** Mesmo nome de `lib/supabase/server.ts` e do `proxy.ts`. */
export const NOME_COOKIE_AUTH = "sb-deskcomm-auth";

/**
 * Cookies que a saída apaga. A sessão do Supabase pode vir em pedaços
 * (`sb-deskcomm-auth.0`). Sessão já morta também entra: o nome segue na lista
 * para o navegador expirar o que ainda tiver.
 */
export function nomesDeCookieDoLogout(presentes: readonly string[]): string[] {
  const apagar = new Set<string>([NOME_COOKIE_AUTH, "active_org", IMPERSONATE_COOKIE_NAME]);
  for (const nome of presentes) {
    if (nome === NOME_COOKIE_AUTH || nome.startsWith(`${NOME_COOKIE_AUTH}.`)) {
      apagar.add(nome);
    }
  }
  return [...apagar];
}

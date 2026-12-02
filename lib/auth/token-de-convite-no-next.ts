/**
 * O convite manda quem ainda não tem senha para `/login?next=/team/accept-invite/…`.
 * Sem extrair o token daí, o "Criar conta" da tela de login abre um cadastro
 * solto — e a pessoa acha que o time está cheio, quando só faltava a senha.
 */
export function tokenDeConviteNoNext(next: string | null | undefined): string | null {
  if (!next) return null;
  let bruto = next.trim();
  try {
    bruto = decodeURIComponent(bruto);
  } catch {
    /* next já veio decodificado */
  }
  const m = bruto.match(/\/team\/accept-invite\/([^/?#]+)/);
  const token = m?.[1]?.trim();
  return token || null;
}

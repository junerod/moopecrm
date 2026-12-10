/**
 * Ligação do escritório em um clique.
 *
 * O FaceJus manda a pessoa logada no CRM para uma tela de confirmação.
 * Esta função só decide se o endereço de volta é o callback do escritório.
 * A chave, o token e o segredo não passam por aqui.
 */

const CAMINHO = /^\/api\/crm\/moope\/parear\/(\d{1,20})$/;

export function voltaDoEscritorio(
  raw: string,
  escritorio: string,
): { ok: true; webhook: string; escritorio: string } | { ok: false; erro: string } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, erro: "O endereço de volta do escritório não é uma URL." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, erro: "O escritório precisa estar em https." };
  }
  if (url.username || url.password || url.search || url.hash) {
    return { ok: false, erro: "O endereço de volta não leva usuário nem parâmetro." };
  }
  const caminho = CAMINHO.exec(url.pathname);
  if (!caminho) {
    return { ok: false, erro: "O endereço de volta não é o da ligação do escritório." };
  }
  if (!/^\d{1,20}$/.test(escritorio) || caminho[1] !== escritorio) {
    return { ok: false, erro: "O escritório da volta não confere." };
  }
  return {
    ok: true,
    escritorio,
    webhook: `${url.origin}/api/crm/moope/webhook/${escritorio}`,
  };
}

export function destinoComCodigo(volta: string, codigo: string, state: string): string {
  const url = new URL(volta);
  url.searchParams.set("codigo", codigo);
  url.searchParams.set("state", state);
  return url.toString();
}

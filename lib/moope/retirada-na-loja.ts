/**
 * O cliente perguntou se o carro sai ou volta em outro lugar.
 * "Retirada terça e devolução sexta" não é isso — é o período do aluguel.
 */
import { FALA_RETIRADA_NA_LOJA } from "@/lib/moope/exemplo-assistente-locadora";

export { FALA_RETIRADA_NA_LOJA };

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const VERBO =
  /\b(entreg\w*|levam|levar|devolv\w*|retir\w*|buscar|busco|busca|delivery)\b/;
const LUGAR =
  /\b(pousada|hotel|aeroporto|endereco|domicilio|residencia|casa|outro lugar|outra cidade)\b/;
/** "entregam na Pousada" / "entregam em Itaipava", e não "entrega na terça" nem "na loja". */
const ENTREGA_EM_ALGUM_LUGAR =
  /\b(entregam|entregar|entrega|entregue|levam|levar)\b(?:\s+\p{L}+){0,6}\s+\b(na|no|em|pra|para|nessa|nesse)\s+(?!(?:a\s+)?(?:loja|terca|segunda|quarta|quinta|sexta|sabado|domingo|manha|tarde|noite|\d))/u;

export function pedeEntregaForaDaLoja(texto: string): boolean {
  const n = semAcento(texto);
  if (!VERBO.test(n)) return false;
  return LUGAR.test(n) || ENTREGA_EM_ALGUM_LUGAR.test(n);
}

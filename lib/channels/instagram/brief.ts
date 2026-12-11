/**
 * Leitura de concorrente sem número inventado.
 *
 * O que entra é o que a pessoa colou (texto público) e os posts da conta
 * dela. Alcance, salvamento e verba do outro perfil não existem aqui —
 * a frase do brief diz isso, para a tela não parecer um relatório de anúncio.
 */
import type { PostLido } from "./leitura";

export function briefDeConcorrente(input: {
  nossos: Pick<PostLido, "legenda" | "comentarios" | "curtidas">[];
  colado: string;
}): { titulo: string; texto: string } {
  const colado = input.colado.trim();
  const nosso = [...input.nossos].sort(
    (a, b) => b.comentarios - a.comentarios || b.curtidas - a.curtidas,
  )[0];
  const linhas = [
    "Isto não é o alcance, o salvamento nem a verba de ninguém. A conta do concorrente não foi autorizada. O que segue é o texto que você colou, comparado com o que a sua conta já fez responder.",
    "",
    "O que você colou",
    colado || "(nada colado)",
  ];
  if (nosso && (nosso.legenda || nosso.comentarios || nosso.curtidas)) {
    linhas.push(
      "",
      "O post seu que mais gerou resposta",
      `${nosso.comentarios} comentários · ${nosso.curtidas} curtidas`,
      nosso.legenda.trim() || "(sem legenda)",
      "",
      "O que fazer com isso",
      "Escreva o próximo rascunho no tom do post que já gerou comentário, usando um gancho do texto colado — oferta, objeção ou pergunta. Não copie a legenda. Não invente um número de alcance.",
    );
  } else {
    linhas.push(
      "",
      "Ainda não há post seu com curtida ou comentário nesta leitura. O rascunho sai do material da empresa, não de um ranking vazio.",
    );
  }
  return { titulo: "Leitura do que está público", texto: linhas.join("\n") };
}

export function rascunhoAPartirDoMaterial(input: {
  material: string;
  nosso?: { legenda: string; comentarios: number } | null;
}): string {
  const material = input.material.trim();
  const linhas = [
    "Ponto de partida. Revise antes de aprovar. Nada disto é publicado sozinho, e não há número de alcance inventado.",
    "",
    "Material da empresa",
    material || "(nada colado)",
  ];
  if (input.nosso?.legenda) {
    linhas.push(
      "",
      `O post seu que mais gerou resposta (${input.nosso.comentarios} comentários)`,
      input.nosso.legenda.trim(),
      "",
      "Escreva a legenda no tom desse post, usando um gancho do material. Não copie a legenda antiga.",
    );
  }
  return linhas.join("\n");
}

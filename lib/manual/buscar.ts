import type { Bloco, Capitulo } from "@/lib/manual/conteudo";

/** Sem acento, minúsculo — o que a pessoa digitou e o que está no texto viram a mesma chave. */
export function normalizarBusca(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function textoDoBloco(b: Bloco): string {
  switch (b.tipo) {
    case "p":
    case "aviso":
      return b.texto;
    case "passos":
    case "lista":
      return b.itens.join(" ");
    case "tabela":
      return [b.cabecalho.join(" "), ...b.linhas.map((l) => l.join(" "))].join(" ");
    case "cards":
      return b.itens.map((item) => `${item.titulo} ${item.texto}`).join(" ");
    case "atalho":
      return `${b.titulo} ${b.cta} ${b.href}`;
  }
}

export function textoDoCapitulo(c: Capitulo): string {
  return [c.titulo, c.resumo, c.palavras.join(" "), ...c.blocos.map(textoDoBloco)].join(" ");
}

export function buscarCapitulos(capitulos: readonly Capitulo[], q: string): Capitulo[] {
  const n = normalizarBusca(q.trim());
  if (!n) return [...capitulos];
  return capitulos.filter((c) => normalizarBusca(textoDoCapitulo(c)).includes(n));
}

export type Acerto = {
  id: string;
  titulo: string;
  resumo: string;
  /** A frase do capítulo em que a busca apareceu. */
  trecho: string;
};

function frasesDoCapitulo(c: Capitulo): string[] {
  const frases = [c.titulo, c.resumo];
  for (const bloco of c.blocos) {
    for (const parte of textoDoBloco(bloco).split(/(?<=[.!?])\s+/)) {
      const s = parte.trim();
      if (s) frases.push(s);
    }
  }
  return frases;
}

function pontosDoTitulo(c: Capitulo, tokens: string[]): number {
  const titulo = normalizarBusca(c.titulo);
  const resumo = normalizarBusca(c.resumo);
  let pontos = 0;
  for (const token of tokens) {
    if (titulo.includes(token)) pontos += 5;
    if (resumo.includes(token)) pontos += 2;
  }
  return pontos;
}

/** A busca do índice: cada acerto é um capítulo, com o trecho que casou. */
export function buscarAcertos(capitulos: readonly Capitulo[], q: string): Acerto[] {
  const tokens = normalizarBusca(q.trim()).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const acertos: Array<Acerto & { pontos: number }> = [];
  for (const c of capitulos) {
    const frases = frasesDoCapitulo(c);
    const texto = normalizarBusca(`${frases.join(" ")} ${c.palavras.join(" ")}`);
    if (!tokens.every((token) => texto.includes(token))) continue;
    const trecho =
      frases.find((f) => tokens.every((token) => normalizarBusca(f).includes(token))) ??
      frases.find((f) => tokens.some((token) => normalizarBusca(f).includes(token))) ??
      c.resumo;
    acertos.push({
      id: c.id,
      titulo: c.titulo,
      resumo: c.resumo,
      trecho,
      pontos: pontosDoTitulo(c, tokens),
    });
  }
  acertos.sort((a, b) => b.pontos - a.pontos || a.titulo.localeCompare(b.titulo, "pt"));
  return acertos.map(({ id, titulo, resumo, trecho }) => ({ id, titulo, resumo, trecho }));
}

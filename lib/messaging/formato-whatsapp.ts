/**
 * Formatação do WhatsApp — a que o celular aplica, e só essa.
 *
 * O que sai no envio continua sendo o texto com os marcadores (`*assim*`).
 * O WhatsApp é quem pinta. Aqui a gente só DECIDE o que pintar na tela, com
 * as mesmas regras, para o atendente não ver asterisco onde o cliente vê
 * negrito.
 *
 * Regras (as do aplicativo, não as do Markdown):
 * - `*negrito*` `_itálico_` `~tachado~` `` `código` `` e ` ```monoespaçado``` `
 * - o marcador cola no texto: `* oi *` não é negrito
 * - não atravessa linha, salvo o monoespaçado de três crases quando o miolo
 *   tem quebra
 * - abre e fecha na borda da palavra: `preço_final` e `2*3` ficam literais
 * - dentro de `http(s)://…` não se formata (o `_` da URL não é itálico)
 * - lista (`* ` / `- ` / `1. `) e citação (`>`) só no começo da linha
 */

export type Marcador = "*" | "_" | "~" | "```";

export type Trecho =
  | { tipo: "texto"; valor: string }
  | { tipo: "negrito" | "italico" | "tachado" | "mono"; filhos: Trecho[] };

export type Bloco =
  | { tipo: "paragrafo"; filhos: Trecho[] }
  | { tipo: "citacao"; filhos: Trecho[] }
  | { tipo: "lista"; ordenada: boolean; itens: { marca: string; filhos: Trecho[] }[] }
  | { tipo: "mono"; valor: string };

const TIPO: Record<string, "negrito" | "italico" | "tachado" | "mono"> = {
  "*": "negrito",
  _: "italico",
  "~": "tachado",
  "`": "mono",
  "```": "mono",
};

function eLetraOuNumero(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[\p{L}\p{N}]/u.test(ch);
}

function bordaAntes(s: string, i: number): boolean {
  if (i <= 0) return true;
  return !eLetraOuNumero(s[i - 1]);
}

function faixasDeUrl(s: string): Array<[number, number]> {
  const faixas: Array<[number, number]> = [];
  for (const m of s.matchAll(/https?:\/\/[^\s]+/gi)) {
    if (m.index === undefined) continue;
    faixas.push([m.index, m.index + m[0].length]);
  }
  return faixas;
}

function emUrl(faixas: Array<[number, number]>, i: number): [number, number] | null {
  for (const faixa of faixas) {
    if (i >= faixa[0] && i < faixa[1]) return faixa;
  }
  return null;
}

function acharFechamento(
  s: string,
  inicio: number,
  marca: string,
  faixas: Array<[number, number]>,
): number {
  let j = inicio;
  while (j < s.length) {
    if (marca !== "```" && s[j] === "\n") return -1;
    if (!emUrl(faixas, j) && s.startsWith(marca, j)) {
      const conteudo = s.slice(inicio, j);
      const depois = s[j + marca.length];
      const depoisOk = depois === undefined || !eLetraOuNumero(depois);
      const antes = s[j - 1];
      const antesOk = marca === "```" || (antes !== undefined && !/\s/.test(antes));
      const mioloOk =
        conteudo.length > 0 &&
        (marca === "```" && conteudo.includes("\n")
          ? true
          : !/^\s/.test(conteudo) && !/\s$/.test(conteudo));
      if (antesOk && depoisOk && mioloOk) return j;
    }
    j += 1;
  }
  return -1;
}

function tentarMarcador(
  s: string,
  i: number,
  faixas: Array<[number, number]>,
): { marca: string; fecha: number } | null {
  if (emUrl(faixas, i)) return null;
  const candidatos: string[] = [];
  if (s.startsWith("```", i)) candidatos.push("```");
  const c = s[i];
  if (c === "*" || c === "_" || c === "~" || c === "`") candidatos.push(c);
  for (const marca of candidatos) {
    if (!bordaAntes(s, i)) continue;
    if (marca !== "```") {
      const depois = s[i + marca.length];
      if (depois === undefined || /\s/.test(depois) || depois === marca) continue;
    }
    const fecha = acharFechamento(s, i + marca.length, marca, faixas);
    if (fecha !== -1) return { marca, fecha };
  }
  return null;
}

function parseInline(s: string): Trecho[] {
  if (!s) return [];
  const faixas = faixasDeUrl(s);
  const out: Trecho[] = [];
  let buffer = "";
  let i = 0;

  const flush = () => {
    if (!buffer) return;
    out.push({ tipo: "texto", valor: buffer });
    buffer = "";
  };

  while (i < s.length) {
    const url = emUrl(faixas, i);
    if (url) {
      buffer += s.slice(i, url[1]);
      i = url[1];
      continue;
    }
    const hit = tentarMarcador(s, i, faixas);
    if (hit) {
      flush();
      const interno = s.slice(i + hit.marca.length, hit.fecha);
      const tipo = TIPO[hit.marca] ?? "mono";
      // Monoespaçado é literal: *dentro* não vira negrito, como no celular.
      const filhos: Trecho[] =
        tipo === "mono" ? [{ tipo: "texto", valor: interno }] : parseInline(interno);
      out.push({ tipo, filhos });
      i = hit.fecha + hit.marca.length;
      continue;
    }
    buffer += s[i];
    i += 1;
  }
  flush();
  return out;
}

function mioloMono(valor: string): string {
  let v = valor;
  if (v.startsWith("\n")) v = v.slice(1);
  if (v.endsWith("\n")) v = v.slice(0, -1);
  return v;
}

/**
 * Tira só o monoespaçado que ocupa linhas. O ` ```oi``` ` da mesma linha
 * fica no texto, para o parser em linha tratar como código inline.
 */
function extrairMonoBloco(
  texto: string,
): Array<{ tipo: "texto"; valor: string } | { tipo: "mono"; valor: string }> {
  const faixas = faixasDeUrl(texto);
  const partes: Array<{ tipo: "texto"; valor: string } | { tipo: "mono"; valor: string }> = [];
  let buf = "";
  let i = 0;
  while (i < texto.length) {
    if (texto.startsWith("```", i) && !emUrl(faixas, i) && bordaAntes(texto, i)) {
      const fecha = acharFechamento(texto, i + 3, "```", faixas);
      if (fecha !== -1 && texto.slice(i + 3, fecha).includes("\n")) {
        const valorBuf = buf.endsWith("\n") ? buf.slice(0, -1) : buf;
        if (valorBuf) partes.push({ tipo: "texto", valor: valorBuf });
        buf = "";
        partes.push({ tipo: "mono", valor: texto.slice(i + 3, fecha) });
        i = fecha + 3;
        if (texto[i] === "\n") i += 1;
        continue;
      }
    }
    buf += texto[i] ?? "";
    i += 1;
  }
  if (buf) partes.push({ tipo: "texto", valor: buf });
  return partes;
}

function linhasParaBlocos(texto: string): Bloco[] {
  if (texto === "") return [];
  const linhas = texto.split("\n");
  const blocos: Bloco[] = [];
  let i = 0;
  while (i < linhas.length) {
    const linha = linhas[i] ?? "";
    if (/^[*-] /.test(linha)) {
      const itens: { marca: string; filhos: Trecho[] }[] = [];
      while (i < linhas.length && /^[*-] /.test(linhas[i] ?? "")) {
        itens.push({ marca: "•", filhos: parseInline((linhas[i] ?? "").slice(2)) });
        i += 1;
      }
      blocos.push({ tipo: "lista", ordenada: false, itens });
      continue;
    }
    if (/^\d+\. /.test(linha)) {
      const itens: { marca: string; filhos: Trecho[] }[] = [];
      while (i < linhas.length) {
        const m = /^(\d+)\. (.*)$/.exec(linhas[i] ?? "");
        if (!m) break;
        itens.push({ marca: `${m[1]}.`, filhos: parseInline(m[2] ?? "") });
        i += 1;
      }
      blocos.push({ tipo: "lista", ordenada: true, itens });
      continue;
    }
    if (linha.startsWith(">")) {
      const filhos: Trecho[] = [];
      while (i < linhas.length && (linhas[i] ?? "").startsWith(">")) {
        if (filhos.length) filhos.push({ tipo: "texto", valor: "\n" });
        filhos.push(...parseInline((linhas[i] ?? "").replace(/^> ?/, "")));
        i += 1;
      }
      blocos.push({ tipo: "citacao", filhos });
      continue;
    }
    blocos.push({ tipo: "paragrafo", filhos: parseInline(linha) });
    i += 1;
  }
  return blocos;
}

export function formatarWhatsapp(texto: string): Bloco[] {
  const normalizado = texto.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const blocos: Bloco[] = [];
  for (const parte of extrairMonoBloco(normalizado)) {
    if (parte.tipo === "mono") blocos.push({ tipo: "mono", valor: mioloMono(parte.valor) });
    else blocos.push(...linhasParaBlocos(parte.valor));
  }
  return blocos;
}

function trechoTemForma(t: Trecho): boolean {
  return t.tipo !== "texto";
}

export function temFormatacao(texto: string): boolean {
  return formatarWhatsapp(texto).some((b) => {
    if (b.tipo === "mono" || b.tipo === "citacao" || b.tipo === "lista") return true;
    return b.filhos.some(trechoTemForma);
  });
}

/** Uma linha, para a lista e para a citação — quebra vira espaço. */
export function achatarParaLinha(blocos: Bloco[]): Trecho[] {
  const out: Trecho[] = [];
  const espaço = () => {
    if (out.length) out.push({ tipo: "texto", valor: " " });
  };
  const plano = (t: Trecho): Trecho => {
    if (t.tipo === "texto") return { tipo: "texto", valor: t.valor.replace(/\n/g, " ") };
    return { tipo: t.tipo, filhos: t.filhos.map(plano) };
  };
  for (const b of blocos) {
    if (b.tipo === "paragrafo" || b.tipo === "citacao") {
      if (b.filhos.length === 0) continue;
      espaço();
      out.push(...b.filhos.map(plano));
    } else if (b.tipo === "mono") {
      espaço();
      out.push({ tipo: "mono", filhos: [{ tipo: "texto", valor: b.valor.replace(/\n/g, " ") }] });
    } else {
      for (const item of b.itens) {
        espaço();
        out.push({ tipo: "texto", valor: `${item.marca} ` }, ...item.filhos.map(plano));
      }
    }
  }
  return out;
}

/**
 * Envolve a seleção com o marcador do WhatsApp. Se já estiver envolvida,
 * tira — o segundo clique desfaz. Seleção com várias linhas (menos o
 * monoespaçado, que pode atravessar) embrulha cada linha: `*a\nb*` não
 * é negrito no celular, `*a*\n*b*` é.
 */
export function aplicarMarcador(
  texto: string,
  inicio: number,
  fim: number,
  marcador: Marcador,
): { texto: string; inicio: number; fim: number } {
  const a = Math.max(0, Math.min(inicio, fim, texto.length));
  const b = Math.max(0, Math.min(Math.max(inicio, fim), texto.length));
  const n = marcador.length;
  const sel = texto.slice(a, b);

  if (sel.includes("\n") && marcador !== "```") {
    const miolo = sel
      .split("\n")
      .map((linha) => {
        if (!linha) return linha;
        if (linha.startsWith(marcador) && linha.endsWith(marcador) && linha.length >= n * 2) {
          return linha.slice(n, -n);
        }
        return marcador + linha + marcador;
      })
      .join("\n");
    return { texto: texto.slice(0, a) + miolo + texto.slice(b), inicio: a, fim: a + miolo.length };
  }

  const antes = texto.slice(Math.max(0, a - n), a);
  const depois = texto.slice(b, b + n);
  if (antes === marcador && depois === marcador) {
    const novo = texto.slice(0, a - n) + sel + texto.slice(b + n);
    return { texto: novo, inicio: a - n, fim: b - n };
  }
  if (sel.startsWith(marcador) && sel.endsWith(marcador) && sel.length >= n * 2) {
    const interno = sel.slice(n, -n);
    return {
      texto: texto.slice(0, a) + interno + texto.slice(b),
      inicio: a,
      fim: a + interno.length,
    };
  }

  const novo = texto.slice(0, a) + marcador + sel + marcador + texto.slice(b);
  if (a === b) {
    const cursor = a + n;
    return { texto: novo, inicio: cursor, fim: cursor };
  }
  return { texto: novo, inicio: a + n, fim: b + n };
}

/**
 * Word guarda o texto em pedaços. A chave {{nome}} às vezes nasce cortada
 * no meio. Antes de trocar, o parágrafo volta a ser uma frase só.
 */
import JSZip from "jszip";

const ARQUIVOS_DE_TEXTO = [
  "word/document.xml",
  "word/header1.xml",
  "word/header2.xml",
  "word/footer1.xml",
  "word/footer2.xml",
];

function decodificar(texto: string): string {
  return texto
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Junta os pedaços de cada parágrafo e troca {{chave}} pelo valor. O que falta fica. */
export function preencherXml(xml: string, valores: Record<string, string>): string {
  return xml.replace(/<w:p\b[\s\S]*?<\/w:p>/g, (paragrafo) => {
    const pedacos = [...paragrafo.matchAll(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g)];
    if (pedacos.length === 0) return paragrafo;
    const junto = pedacos.map((p) => decodificar(p[2] ?? "")).join("");
    if (!junto.includes("{{")) return paragrafo;
    const preenchido = junto.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (token, chave: string) => {
      const valor = valores[chave];
      return valor ? valor : token;
    });
    let i = 0;
    return paragrafo.replace(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g, () => {
      const conteudo = i === 0 ? escapar(preenchido) : "";
      i += 1;
      return `<w:t xml:space="preserve">${conteudo}</w:t>`;
    });
  });
}

export async function preencherDocx(
  arquivo: Uint8Array,
  valores: Record<string, string>,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(arquivo);
  for (const nome of ARQUIVOS_DE_TEXTO) {
    const entrada = zip.file(nome);
    if (!entrada) continue;
    const xml = await entrada.async("string");
    zip.file(nome, preencherXml(xml, valores));
  }
  return zip.generateAsync({ type: "uint8array" });
}

export async function textoDoDocx(arquivo: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(arquivo);
  const entrada = zip.file("word/document.xml");
  if (!entrada) return "";
  const xml = await entrada.async("string");
  const linhas: string[] = [];
  for (const paragrafo of xml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)) {
    const pedacos = [...paragrafo[0].matchAll(/<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g)];
    const junto = pedacos.map((p) => decodificar(p[2] ?? "")).join("");
    if (junto.trim()) linhas.push(junto);
  }
  return linhas.join("\n");
}

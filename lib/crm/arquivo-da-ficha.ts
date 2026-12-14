/**
 * O que a ficha aceita guardar. Executável e página não entram.
 * O byte mora no R2; aqui só se decide se o arquivo pode.
 */

const EXTENSOES = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "txt",
  "csv",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "odt",
  "ods",
  "rtf",
]);

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  rtf: "application/rtf",
};

export const TETO_DO_ARQUIVO = 8_388_608;

export function extensaoDoNome(nome: string): string {
  const limpo = nome.trim().toLowerCase().split(/[/\\]/).pop() ?? "";
  const ponto = limpo.lastIndexOf(".");
  if (ponto < 1) return "";
  return limpo.slice(ponto + 1);
}

export function arquivoAceito(
  nome: string,
  bytes: Uint8Array,
): { ok: true; ext: string; mime: string } | { ok: false; motivo: string } {
  if (bytes.byteLength === 0) return { ok: false, motivo: "O arquivo está vazio." };
  if (bytes.byteLength > TETO_DO_ARQUIVO) return { ok: false, motivo: "O arquivo passa de 8 MB." };
  const ext = extensaoDoNome(nome);
  if (!EXTENSOES.has(ext)) return { ok: false, motivo: "Esse tipo de arquivo não entra na ficha." };
  const inicio = Buffer.from(bytes.subarray(0, 8)).toString("utf8");
  if (inicio.startsWith("MZ") || inicio.startsWith("#!") || inicio.toLowerCase().startsWith("<html")) {
    return { ok: false, motivo: "Esse arquivo não entra na ficha." };
  }
  if (ext === "pdf" && !inicio.startsWith("%PDF")) {
    return { ok: false, motivo: "O PDF não parece um PDF." };
  }
  if (ext === "docx" && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    return { ok: false, motivo: "O Word não parece um .docx." };
  }
  return { ok: true, ext, mime: MIME[ext] ?? "application/octet-stream" };
}

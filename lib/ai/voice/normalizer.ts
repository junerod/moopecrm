/**
 * Normalizador de texto escrito → texto falado natural em português do Brasil.
 *
 * Princípio sagrado: o texto canônico (que passou pelos guardrails `before_send`
 * e fica salvo no histórico/Inbox) NUNCA é alterado. Este módulo produz apenas
 * a versão otimizada para o motor de fala pronunciar com naturalidade de
 * conversa no WhatsApp (sem ler asteriscos, barras, URLs ou siglas secas).
 */
import type { EntradaPronuncia } from "./config";

const UNIDADES = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "catorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];

const DEZENAS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];

const CENTENAS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

const MESES = [
  "",
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** Inteiro de 0 até 999.999 por extenso em PT-BR. */
export function numeroPorExtenso(n: number): string {
  const inteiro = Math.floor(Math.abs(n));
  if (!Number.isFinite(inteiro)) return String(n);
  if (inteiro === 0) return "zero";
  if (inteiro === 100) return "cem";

  if (inteiro < 20) return UNIDADES[inteiro]!;
  if (inteiro < 100) {
    const d = Math.floor(inteiro / 10);
    const u = inteiro % 10;
    return u === 0 ? DEZENAS[d]! : `${DEZENAS[d]} e ${UNIDADES[u]}`;
  }
  if (inteiro < 1000) {
    const c = Math.floor(inteiro / 100);
    const r = inteiro % 100;
    if (r === 0) return c === 1 ? "cem" : CENTENAS[c]!;
    return `${CENTENAS[c]} e ${numeroPorExtenso(r)}`;
  }
  if (inteiro < 1_000_000) {
    const mil = Math.floor(inteiro / 1000);
    const r = inteiro % 1000;
    const prefixo = mil === 1 ? "mil" : `${numeroPorExtenso(mil)} mil`;
    if (r === 0) return prefixo;
    const conector = r < 100 || r % 100 === 0 ? " e " : " ";
    return `${prefixo}${conector}${numeroPorExtenso(r)}`;
  }
  return String(inteiro);
}

/** Formata valor monetário em reais para leitura falada natural. */
export function realPorExtenso(bruto: string): string {
  const limpo = bruto.replace(/\./g, "").trim();
  const [parteInteira = "0", parteCentavos = ""] = limpo.split(",");
  const reais = Number(parteInteira);
  const centavos = parteCentavos ? Number(parteCentavos.padEnd(2, "0").slice(0, 2)) : 0;

  if (!Number.isFinite(reais) || !Number.isFinite(centavos)) return bruto;

  const partes: string[] = [];
  if (reais > 0 || centavos === 0) {
    const textoReais = numeroPorExtenso(reais);
    partes.push(`${textoReais} ${reais === 1 ? "real" : "reais"}`);
  }
  if (centavos > 0) {
    const textoCentavos = numeroPorExtenso(centavos);
    partes.push(`${textoCentavos} ${centavos === 1 ? "centavo" : "centavos"}`);
  }
  return partes.join(" e ");
}

function escapeRegex(valor: string): string {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function aplicarDicionario(
  texto: string,
  dicionario: readonly EntradaPronuncia[],
): string {
  let out = texto;
  for (const item of dicionario) {
    const escrito = item.escrito.trim();
    const falar = item.falar.trim();
    if (!escrito || !falar) continue;
    const rx = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegex(escrito)}(?![\\p{L}\\p{N}_])`, "giu");
    out = out.replace(rx, falar);
  }
  return out;
}

/**
 * Converte texto escrito em texto natural para síntese de voz PT-BR.
 */
export function normalizarTextoParaFala(
  textoOriginal: string,
  dicionario: readonly EntradaPronuncia[] = [],
): string {
  let t = String(textoOriginal ?? "");

  // 1. Remove URLs (links sempre vão escritos — ninguém soletra https:// num áudio).
  t = t.replace(/https?:\/\/\S+/gi, "");
  t = t.replace(/\bwww\.[^\s]+/gi, "");

  // 2. Remove formatação Markdown / WhatsApp preservando o texto interno.
  t = t.replace(/```[\s\S]*?```/g, " ");
  t = t.replace(/`([^`]+)`/g, "$1");
  t = t.replace(/\*\*([^*]+)\*\*/g, "$1");
  t = t.replace(/\*([^*\n]+)\*/g, "$1");
  t = t.replace(/_([^_\n]+)_/g, "$1");
  t = t.replace(/~([^~\n]+)~/g, "$1");
  t = t.replace(/^#{1,6}\s+/gm, "");
  // Bullets viram pausas naturais.
  t = t.replace(/^\s*[-•▪▸*]\s+/gm, "");

  // 3. Remove emojis e símbolos decorativos.
  t = t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "");

  // 4. Moeda brasileira: R$ 1.250,00 → mil duzentos e cinquenta reais.
  t = t.replace(
    /R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/gi,
    (_m, valor: string) => realPorExtenso(valor),
  );

  // 5. Porcentagens: 10% / 5,5% → dez por cento / cinco vírgula cinco por cento.
  t = t.replace(/(\d+)(?:,(\d+))?\s*%/g, (_m, intPart: string, decPart?: string) => {
    const base = numeroPorExtenso(Number(intPart));
    if (!decPart) return `${base} por cento`;
    return `${base} vírgula ${numeroPorExtenso(Number(decPart))} por cento`;
  });

  // 6. Datas DD/MM ou DD/MM/AAAA (quando dia 1..31 e mês 1..12).
  t = t.replace(
    /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g,
    (match, dStr: string, mStr: string, yStr?: string) => {
      const dia = Number(dStr);
      const mes = Number(mStr);
      if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return match;
      const diaTexto = dia === 1 ? "primeiro" : numeroPorExtenso(dia);
      const mesTexto = MESES[mes]!;
      if (!yStr) return `${diaTexto} de ${mesTexto}`;
      const anoNum = yStr.length === 2 ? 2000 + Number(yStr) : Number(yStr);
      return `${diaTexto} de ${mesTexto} de ${numeroPorExtenso(anoNum)}`;
    },
  );

  // 7. Horários: 14h30 / 14:30 / 9h → catorze e trinta / nove horas.
  t = t.replace(/\b(\d{1,2})[h:](\d{2})\b/gi, (match, hStr: string, minStr: string) => {
    const h = Number(hStr);
    const min = Number(minStr);
    if (h > 23 || min > 59) return match;
    const hTexto = h === 1 ? "uma" : h === 2 ? "duas" : numeroPorExtenso(h);
    if (min === 0) return `${hTexto} ${h === 1 ? "hora" : "horas"}`;
    if (min === 30) return `${hTexto} e meia`;
    return `${hTexto} e ${numeroPorExtenso(min)}`;
  });
  t = t.replace(/\b(\d{1,2})h\b/gi, (match, hStr: string) => {
    const h = Number(hStr);
    if (h > 23) return match;
    const hTexto = h === 1 ? "uma" : h === 2 ? "duas" : numeroPorExtenso(h);
    return `${hTexto} ${h === 1 ? "hora" : "horas"}`;
  });

  // 8. Abreviações comuns de atendimento.
  t = t.replace(/\bkm\b/gi, "quilômetros");
  t = t.replace(/\bobs\.:?/gi, "observação:");
  t = t.replace(/\bqtd\.?/gi, "quantidade");
  t = t.replace(/\bunid\.?\b/gi, "unidades");
  t = t.replace(/\b(\d+)\s*min\b/gi, (_m, n: string) => `${numeroPorExtenso(Number(n))} minutos`);
  t = t.replace(/\b(\d+)\s*d\b/gi, (_m, n: string) => `${numeroPorExtenso(Number(n))} dias`);
  t = t.replace(/\bvc\b/gi, "você");
  t = t.replace(/\bpra\b/gi, "para");
  t = t.replace(/\bqdo\b/gi, "quando");

  // 9. Dicionário de pronúncia configurável pela empresa.
  t = aplicarDicionario(t, dicionario);

  // 10. Quebras de linha viram pausas naturais de frase e espaços extras somem.
  t = t.replace(/\n{2,}/g, ". ");
  t = t.replace(/\n/g, ". ");
  t = t.replace(/\s*\.\s*\./g, ".");
  t = t.replace(/\s+([,.!?;:])/g, "$1");
  t = t.replace(/\s{2,}/g, " ").trim();

  return t;
}

/**
 * Gera uma fala curta, natural e segura para acompanhar um texto com valores,
 * cotação, Pix ou links no modo Combo.
 *
 * Nunca cita nem recalcula números: os valores exatos já estão visíveis na tela
 * do WhatsApp na mensagem escrita enviada imediatamente antes.
 */
export function gerarFalaCurtaDoCombo(textoPrincipal: string): string {
  const lower = textoPrincipal.toLowerCase();
  const temPixOuPagamento =
    /\bpix\b|boleto|copia e cola|chave pix|pagamento|fatura/i.test(lower);
  const temLink = /https?:\/\/|www\./i.test(lower);
  const temCotacao =
    /cota[cç][aã]o|di[aá]ria|total|r\$\s*\d|or[cç]amento|tabela/i.test(lower);

  if (temPixOuPagamento && temCotacao) {
    return "Prontinho! Te deixei os valores e os dados certinhos aqui por escrito para ficar fácil de conferir e copiar. Se quiser que eu já avance com você, é só me avisar!";
  }
  if (temPixOuPagamento) {
    return "Prontinho! Te mandei os dados de pagamento aqui por escrito para você copiar com facilidade. Assim que concluir, pode me chamar por aqui.";
  }
  if (temCotacao) {
    return "Prontinho! Te mandei todos os valores certinhos aqui na tela para você visualizar com calma. Se quiser ajustar alguma opção ou já fechar, me avisa que eu te ajudo!";
  }
  if (temLink) {
    return "Te enviei o link certinho aqui por escrito para você abrir direto pelo celular. Qualquer dúvida enquanto olha, é só me falar!";
  }
  return "Te mandei os detalhes organizadinhos aqui por escrito para ficar fácil de consultar. Se precisar de alguma coisa, estou por aqui!";
}

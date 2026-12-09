/**
 * Boleto, PIX, contrato e documento do cadastro que já existe.
 *
 * A frase sai sem o modelo só quando a gestão devolveu o fato e a locadora
 * ligou o modo misto. Com o interruptor desligado a consulta acontece do
 * mesmo jeito: a fala fica nula e a instrução leva o fato para a IA, que
 * escreve sem buscar de novo. Cadastro que não casa, link ausente e PIX sem
 * URL não viram frase pronta.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  carregarConexaoLocadora,
  consultarDocumentos,
  consultarLocacao,
  getRetratoLocatario,
  lookupLocatario,
  obterSegundaVia,
  type ItemOperacional,
  type LocacaoResumo,
  type RetratoLocatario,
  type SegundaViaOficial,
} from "@/lib/moope/cliente-locadora";
import { respostaDiretaDaConexao } from "@/lib/moope/resposta-direta";

export interface PerguntaDeCadastro {
  boleto: boolean;
  pix: boolean;
  contrato: boolean;
  documentos: boolean;
  atraso: boolean;
}

export interface CapacidadesDoCadastro {
  boleto: boolean;
  contrato: boolean;
  documentos: boolean;
}

export interface ResolucaoDoCadastro {
  fala: string | null;
  /** Fato já consultado, para a IA escrever quando a frase pronta não sai. */
  instrucao: string;
  /** Ferramentas que esta mensagem já consultou. O turno tira da IA. */
  jaConsultadas: string[];
}

const VAZIO: ResolucaoDoCadastro = { fala: null, instrucao: "", jaConsultadas: [] };

function ferramentasDoPedido(pedido: {
  boleto: boolean;
  atraso: boolean;
  contrato: boolean;
  documentos: boolean;
}): string[] {
  const ids: string[] = [];
  if (pedido.boleto || pedido.atraso) {
    ids.push("moope_obter_segunda_via", "moope_consultar_financeiro");
  }
  if (pedido.contrato) ids.push("moope_consultar_locacao");
  if (pedido.documentos) ids.push("moope_consultar_documentos");
  return ids;
}

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function lerPerguntaDeCadastro(texto: string): PerguntaDeCadastro | null {
  const n = semAcento(texto);
  const boleto = /\b(boleto|fatura|segunda\s+via|2\s*a?\s*via)\b/.test(n);
  const pix = /\bpix\b/.test(n);
  const contrato = /\b(meu contrato|minha locacao|minha placa|meu carro|qual a placa)\b/.test(n);
  const documentos = /\b(meu documento|meus documentos|documentos do contrato)\b/.test(n);
  const atraso = /\b(quanto devo|estou devendo|em atraso|dias de atraso|meu debito)\b/.test(n);
  if (!boleto && !pix && !contrato && !documentos && !atraso) return null;
  return { boleto, pix, contrato, documentos, atraso };
}

function linkHttps(url: string | null): string | null {
  if (!url) return null;
  return /^https:\/\//i.test(url) ? url : null;
}

function diaBr(isoData: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoData)) return null;
  const [ano, mes, dia] = isoData.split("-");
  return `${dia}/${mes}/${ano}`;
}

function statusLegivel(status: string | null): string | null {
  const s = status?.trim() ?? "";
  if (!s || /[_0-9]/.test(s)) return null;
  return s.toLowerCase();
}

function falaDoBoleto(pedido: PerguntaDeCadastro, via: SegundaViaOficial): string | null {
  const boleto = linkHttps(via.boleto_url);
  const pix = linkHttps(via.pix_url);
  const linhas: string[] = [];
  if (pedido.boleto) {
    if (boleto) linhas.push(`Segunda via do boleto: ${boleto}`);
    else if (!pedido.pix) {
      const portal = linkHttps(via.portal_url);
      if (!portal) return null;
      linhas.push(`O boleto abre no portal: ${portal}`);
    } else return null;
  }
  if (pedido.pix) {
    if (!pix) return null;
    linhas.push(`PIX: ${pix}`);
  }
  return linhas.length > 0 ? linhas.join("\n") : null;
}

function falaDoContrato(itens: LocacaoResumo[]): string | null {
  const linhas = itens.slice(0, 3).map((item) => {
    const partes: string[] = [];
    if (item.veiculo) partes.push(item.veiculo);
    if (item.placa) partes.push(`placa ${item.placa}`);
    const status = statusLegivel(item.status);
    if (status) partes.push(status);
    const inicio = item.inicio ? diaBr(item.inicio) : null;
    const fim = item.termino ? diaBr(item.termino) : null;
    if (inicio && fim) partes.push(`de ${inicio} a ${fim}`);
    else if (inicio) partes.push(`desde ${inicio}`);
    return partes.join(", ");
  }).filter((linha) => linha.length > 0);
  if (linhas.length === 0) return null;
  return `Sua locação: ${linhas.join(". ")}.`;
}

function reais(n: number): string {
  const fixo = n.toFixed(2);
  const ponto = fixo.indexOf(".");
  const inteiro = fixo.slice(0, ponto);
  const frac = fixo.slice(ponto + 1);
  const mil = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${mil},${frac}`;
}

function falaDoAtraso(retrato: RetratoLocatario): string | null {
  const linhas: string[] = [];
  if (retrato.amount_cents != null && retrato.amount_cents > 0) {
    linhas.push(`Em aberto: ${reais(retrato.amount_cents / 100)}.`);
  }
  if (retrato.days_late != null && retrato.days_late > 0) {
    linhas.push(`Atraso de ${retrato.days_late} dias.`);
  }
  if (linhas.length === 0) return null;
  return linhas.join(" ");
}

function contratoDoRetrato(retrato: RetratoLocatario): LocacaoResumo {
  return {
    locacao_id: retrato.locatario_id,
    status: retrato.contrato_status,
    inicio: null,
    termino: null,
    veiculo: retrato.veiculo_modelo,
    placa: retrato.placa,
    valor: null,
    renovacao: null,
  };
}

function falaDosDocumentos(itens: ItemOperacional[]): string | null {
  const nomes = itens
    .map((item) => item.descricao.trim())
    .filter((nome) => nome.length > 0 && nome.toLowerCase() !== "documentos");
  if (nomes.length === 0) return null;
  return `No cadastro constam: ${nomes.slice(0, 6).join(", ")}.`;
}

/**
 * A frase pronta só sai com o modo misto ligado e o fato inteiro.
 * A consulta roda também desligada, para a IA escrever em cima do que voltou.
 */
export async function resolverPerguntaDeCadastro(
  admin: SupabaseClient,
  orgId: string,
  texto: string,
  phone: string | null,
  capacidades: CapacidadesDoCadastro,
  deps: { fetchFn?: typeof fetch } = {},
): Promise<ResolucaoDoCadastro> {
  const pergunta = lerPerguntaDeCadastro(texto);
  if (!pergunta) return VAZIO;
  const pedeBoleto = (pergunta.boleto || pergunta.pix) && capacidades.boleto;
  const pedeContrato = pergunta.contrato && capacidades.contrato;
  const pedeDocumentos = pergunta.documentos && capacidades.documentos;
  const pedeAtraso = pergunta.atraso && capacidades.boleto;
  if (!pedeBoleto && !pedeContrato && !pedeDocumentos && !pedeAtraso) return VAZIO;
  if ((pergunta.boleto || pergunta.pix || pergunta.atraso) && !capacidades.boleto) return VAZIO;
  if (pergunta.contrato && !capacidades.contrato) return VAZIO;
  if (pergunta.documentos && !capacidades.documentos) return VAZIO;
  const numero = phone?.trim() ?? "";
  if (!numero) return VAZIO;
  const conn = await carregarConexaoLocadora(admin, orgId);
  if (!conn || conn.kind !== "locadora" || conn.status !== "active") return VAZIO;

  const quem = await lookupLocatario(admin, orgId, { phone: numero }, deps);
  if (!quem.ok) {
    return {
      fala: null,
      instrucao:
        "Este telefone não está no cadastro da gestão. Não invente boleto, PIX, placa, documento nem valor. Diga que não encontrou o cadastro neste número.",
      jaConsultadas: ferramentasDoPedido({
        boleto: pedeBoleto,
        atraso: pedeAtraso,
        contrato: pedeContrato,
        documentos: pedeDocumentos,
      }),
    };
  }

  let retratoCache: Awaited<ReturnType<typeof getRetratoLocatario>> | null = null;
  const retrato = async () => {
    if (!retratoCache) retratoCache = await getRetratoLocatario(admin, orgId, quem.locatario_id, deps);
    return retratoCache;
  };

  const fatos: string[] = [];
  const faltas: string[] = [];
  const jaConsultadas: string[] = [];
  let pediu = 0;
  let fechou = 0;
  const anotar = (fala: string | null, quandoFalta: string, ferramentas: string[], consultou: boolean) => {
    pediu += 1;
    if (!consultou) return;
    if (fala) {
      fatos.push(fala);
      fechou += 1;
    } else {
      faltas.push(quandoFalta);
    }
    jaConsultadas.push(...ferramentas);
  };

  if (pedeBoleto) {
    const via = await obterSegundaVia(admin, orgId, quem.locatario_id, deps);
    let fala = via.ok ? falaDoBoleto(pergunta, via) : null;
    let consultou = via.ok;
    if (!fala) {
      const r = await retrato();
      if (r.ok) {
        consultou = true;
        fala = falaDoBoleto(pergunta, {
          boleto_url: r.boleto_url ?? r.invoice_url,
          pix_url: null,
          portal_url: r.portal_url,
        });
      }
    }
    const falta = pergunta.pix
      ? "O PIX pedido não tem link https. Não invente URL."
      : "O boleto pedido não tem link https. Não invente URL.";
    anotar(fala, falta, ["moope_obter_segunda_via", "moope_consultar_financeiro"], consultou);
  }
  if (pedeAtraso) {
    const r = await retrato();
    anotar(
      r.ok ? falaDoAtraso(r) : null,
      "A ficha não trouxe valor em aberto nem dia de atraso. Não invente número.",
      ["moope_consultar_financeiro"],
      r.ok,
    );
  }
  if (pedeContrato) {
    const loc = await consultarLocacao(admin, orgId, quem.locatario_id, deps);
    let fala = loc.ok ? falaDoContrato(loc.itens) : null;
    let consultou = loc.ok;
    if (!fala) {
      const r = await retrato();
      if (r.ok) {
        consultou = true;
        fala = falaDoContrato([contratoDoRetrato(r)]);
      }
    }
    anotar(
      fala,
      "A gestão não trouxe modelo nem placa desta locação. Não invente.",
      ["moope_consultar_locacao"],
      consultou,
    );
  }
  if (pedeDocumentos) {
    const docs = await consultarDocumentos(admin, orgId, quem.locatario_id, deps);
    anotar(
      docs.ok ? falaDosDocumentos(docs.itens) : null,
      "A gestão não listou documento neste cadastro. Não invente tipo.",
      ["moope_consultar_documentos"],
      docs.ok,
    );
  }

  const tudoFechado = pediu > 0 && fechou === pediu;
  if (tudoFechado && respostaDiretaDaConexao(conn)) {
    return { fala: fatos.join("\n\n"), instrucao: "", jaConsultadas: [] };
  }
  if (fatos.length === 0 && faltas.length === 0) return VAZIO;
  return {
    fala: null,
    instrucao:
      "Consulta do cadastro desta mensagem, já feita na gestão.\n" +
      [...fatos, ...faltas].join("\n") +
      "\nEscreva só o que está acima. Não invente link, placa, documento nem valor.",
    jaConsultadas: [...new Set(jaConsultadas)],
  };
}

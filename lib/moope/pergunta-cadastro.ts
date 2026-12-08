/**
 * Boleto, PIX, contrato e documento do cadastro que já existe.
 *
 * A frase sai sem o modelo só quando a gestão devolveu o fato e a locadora
 * ligou a resposta direta. Cadastro que não casa, link ausente e PIX sem URL
 * ficam com fala nula: quem escreve continua sendo o modelo.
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
 * Sem telefone, sem interruptor ou sem o fato, a fala fica nula.
 * A consulta só sai quando a locadora ligou a resposta direta.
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
  if (!pergunta) return { fala: null };
  const pedeBoleto = (pergunta.boleto || pergunta.pix) && capacidades.boleto;
  const pedeContrato = pergunta.contrato && capacidades.contrato;
  const pedeDocumentos = pergunta.documentos && capacidades.documentos;
  const pedeAtraso = pergunta.atraso && capacidades.boleto;
  if (!pedeBoleto && !pedeContrato && !pedeDocumentos && !pedeAtraso) return { fala: null };
  if ((pergunta.boleto || pergunta.pix || pergunta.atraso) && !capacidades.boleto) return { fala: null };
  if (pergunta.contrato && !capacidades.contrato) return { fala: null };
  if (pergunta.documentos && !capacidades.documentos) return { fala: null };
  const numero = phone?.trim() ?? "";
  if (!numero) return { fala: null };
  const conn = await carregarConexaoLocadora(admin, orgId);
  if (!respostaDiretaDaConexao(conn)) return { fala: null };

  const quem = await lookupLocatario(admin, orgId, { phone: numero }, deps);
  if (!quem.ok) return { fala: null };

  let retratoCache: Awaited<ReturnType<typeof getRetratoLocatario>> | null = null;
  const retrato = async () => {
    if (!retratoCache) retratoCache = await getRetratoLocatario(admin, orgId, quem.locatario_id, deps);
    return retratoCache;
  };

  const partes: Array<string | null> = [];
  if (pedeBoleto) {
    const via = await obterSegundaVia(admin, orgId, quem.locatario_id, deps);
    let fala = via.ok ? falaDoBoleto(pergunta, via) : null;
    if (!fala) {
      const r = await retrato();
      if (r.ok) {
        fala = falaDoBoleto(pergunta, {
          boleto_url: r.boleto_url ?? r.invoice_url,
          pix_url: null,
          portal_url: r.portal_url,
        });
      }
    }
    partes.push(fala);
  }
  if (pedeAtraso) {
    const r = await retrato();
    partes.push(r.ok ? falaDoAtraso(r) : null);
  }
  if (pedeContrato) {
    const loc = await consultarLocacao(admin, orgId, quem.locatario_id, deps);
    let fala = loc.ok ? falaDoContrato(loc.itens) : null;
    if (!fala) {
      const r = await retrato();
      if (r.ok) fala = falaDoContrato([contratoDoRetrato(r)]);
    }
    partes.push(fala);
  }
  if (pedeDocumentos) {
    const docs = await consultarDocumentos(admin, orgId, quem.locatario_id, deps);
    partes.push(docs.ok ? falaDosDocumentos(docs.itens) : null);
  }
  if (partes.some((p) => p === null)) return { fala: null };
  return { fala: partes.join("\n\n") };
}

/**
 * O que a tela de execuções mostrava era só a chamada ao provedor.
 * Copiloto que recusa sem modelo, automação que só etiqueta e leitura da
 * base não entram em `llm_calls`. Esta lista junta os quatro e diz qual
 * é inteligência e qual não é. Não carrega texto de conversa.
 */

export type OrigemDoFeito = "ia" | "copiloto" | "automacao" | "base";

export interface Feito {
  id: string;
  quando: string;
  origem: OrigemDoFeito;
  titulo: string;
  detalhe: string;
}

export interface SugestaoParaFeito {
  created_at: string;
  status: string;
  model: string | null;
}

export interface AutomacaoParaFeito {
  id: string;
  created_at: string;
  status: string;
  nome: string;
  acoes: string[];
}

export interface FonteParaFeito {
  id: string;
  name: string;
  last_index_status: string | null;
  last_index_error: string | null;
  chunks_count: number;
  last_indexed_at: string | null;
}

export interface ChamadaParaFeito {
  id: string;
  created_at: string;
  status: string;
  pontoRotulo: string;
}

const ACAO: Record<string, string> = {
  add_tag: "adicionou uma etiqueta",
  create_or_move_lead: "criou ou moveu um lead",
  send_whatsapp_message: "enviou mensagem no WhatsApp",
  send_ai_message: "pediu um texto da inteligência",
  assign_owner: "atribuiu um atendente",
  call_webhook: "avisou outro sistema",
};

const STATUS_AUTOMACAO: Record<string, string> = {
  success: "Concluiu.",
  failed: "Falhou.",
  partial: "Fez só uma parte.",
  adiado: "Ficou para enviar depois.",
};

function diaEmSaoPaulo(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);
}

function fraseDaAcao(tipo: string): string {
  return ACAO[tipo] ?? "executou uma ação";
}

function detalheDoCopiloto(model: string | null, status: string, quantas: number): string {
  const vezes = quantas === 1 ? "1 vez" : `${quantas} vezes`;
  if (model === "recusa-sem-fonte") {
    return `${vezes} o copiloto montou um rascunho sem chamar a inteligência, porque a base não tinha fonte para a pergunta. Ficou como sugestão. Não saiu no WhatsApp.`;
  }
  if (status === "used") {
    return `${vezes} a sugestão do copiloto foi usada por alguém. Isso não é o assistente enviando sozinho.`;
  }
  return `${vezes} o copiloto deixou uma sugestão na conversa. Não é mensagem enviada.`;
}

function detalheDaFonte(fonte: FonteParaFeito): string {
  if (fonte.last_index_status === "failed") {
    const erro = (fonte.last_index_error ?? "").trim();
    return erro
      ? `A leitura desta fonte falhou. ${erro} Isso não é uma resposta ao cliente.`
      : "A leitura desta fonte falhou. Isso não é uma resposta ao cliente.";
  }
  if ((fonte.chunks_count ?? 0) > 0) {
    const n = fonte.chunks_count;
    return `A base guardou ${n} ${n === 1 ? "trecho" : "trechos"}. Isso alimenta o copiloto. Não responde o cliente sozinho.`;
  }
  return "Esta fonte ainda não foi lida. Não há o que o copiloto consultar aqui.";
}

export function montarFeitos(entrada: {
  sugestoes: SugestaoParaFeito[];
  automacoes: AutomacaoParaFeito[];
  fontes: FonteParaFeito[];
  chamadas: ChamadaParaFeito[];
}): Feito[] {
  const feitos: Feito[] = [];

  const grupos = new Map<string, { quando: string; status: string; model: string | null; quantas: number }>();
  for (const s of entrada.sugestoes) {
    const dia = diaEmSaoPaulo(s.created_at);
    const model = s.model ?? "";
    const chave = `${dia}|${s.status}|${model}`;
    const atual = grupos.get(chave);
    if (!atual) {
      grupos.set(chave, { quando: s.created_at, status: s.status, model: s.model, quantas: 1 });
    } else {
      atual.quantas += 1;
      if (s.created_at > atual.quando) atual.quando = s.created_at;
    }
  }
  for (const [chave, grupo] of grupos) {
    const semModelo = grupo.model === "recusa-sem-fonte" || !grupo.model;
    feitos.push({
      id: `copiloto:${chave}`,
      quando: grupo.quando,
      origem: "copiloto",
      titulo: semModelo
        ? "Rascunho do copiloto, sem inteligência"
        : "Sugestão do copiloto",
      detalhe: detalheDoCopiloto(grupo.model, grupo.status, grupo.quantas),
    });
  }

  for (const a of entrada.automacoes) {
    const frases = [...new Set(a.acoes.map(fraseDaAcao))];
    const oQue = frases.length > 0 ? frases.join(", ") : "não registrou a ação";
    const pediuIa = a.acoes.includes("send_ai_message");
    feitos.push({
      id: `automacao:${a.id}`,
      quando: a.created_at,
      origem: "automacao",
      titulo: a.nome || "Automação",
      detalhe: `${pediuIa ? "A automação pediu texto da inteligência. " : "Automação, não é inteligência. "}Ela ${oQue}. ${STATUS_AUTOMACAO[a.status] ?? "Registrou o resultado."}`,
    });
  }

  for (const f of entrada.fontes) {
    feitos.push({
      id: `base:${f.id}`,
      quando: f.last_indexed_at ?? "1970-01-01T00:00:00.000Z",
      origem: "base",
      titulo: f.name || "Fonte da base",
      detalhe: detalheDaFonte(f),
    });
  }

  for (const c of entrada.chamadas) {
    feitos.push({
      id: `ia:${c.id}`,
      quando: c.created_at,
      origem: "ia",
      titulo: c.pontoRotulo || "Chamada de inteligência",
      detalhe:
        c.status === "erro"
          ? "A inteligência foi chamada e falhou. O detalhe da falha está na aba Execuções."
          : "A inteligência foi chamada. Isto é uma execução de IA.",
    });
  }

  const porData = (a: Feito, b: Feito) => (a.quando < b.quando ? 1 : a.quando > b.quando ? -1 : 0);
  const cabem = (origem: OrigemDoFeito) =>
    feitos.filter((f) => f.origem === origem).sort(porData).slice(0, 20);
  return [...cabem("ia"), ...cabem("copiloto"), ...cabem("automacao"), ...cabem("base")].sort(porData);
}

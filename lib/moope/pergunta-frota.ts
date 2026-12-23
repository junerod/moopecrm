/**
 * A pergunta de carro não espera o modelo lembrar da ferramenta.
 *
 * Na Absoluta a pessoa perguntava se a Saveiro estava livre e a resposta era
 * "vou verificar com a equipe", sem a consulta sair. Em dezembro a mesma
 * locadora confirmou um Argo que não está na frota e tratou carro alugado
 * como disponível: o modelo escreveu porque "Fita ARGO, 2 dias" não era lido
 * como pergunta de frota, e "2 dias" não é data.
 *
 * O fato de frota sai na frase, com o interruptor do modo misto desligado ou
 * não. A IA não reescreve "não temos", "está alugado" nem "está disponível".
 *
 * A lista inteira cabe numa consulta (dezenas de carros) e fica no processo:
 * a frase cita no máximo três opções reais. "Disponível" do endpoint não
 * cobre carro ALUGADO/RESERVADO nem contrato de placa que ainda ocupa o dia.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  carregarConexaoLocadora,
  consultarCotacao,
  consultarDisponibilidade,
  consultarLocacao,
  listarOferta,
  lookupLocatario,
  type AlternativaDeFrota,
  type KmLimitado,
  type OfertaItem,
  type PacoteHoras,
  type ResultadoCotacao,
  type ResultadoDisponibilidade,
  type ResultadoOferta,
} from "@/lib/moope/cliente-locadora";
import { textoDaCotacao, tipoKmDaMensagem } from "@/lib/moope/formato-cotacao";
import { respostaDiretaDaConexao } from "@/lib/moope/resposta-direta";

const PARADA = new Set([
  "a", "o", "as", "os", "um", "uma", "de", "da", "do", "das", "dos", "em", "no", "na",
  "nos", "nas", "para", "pra", "pro", "por", "com", "sem", "que", "se", "e", "ou",
  "esta", "estar", "estao", "livre", "livres", "disponivel", "disponiveis",
  "alugado", "alugada", "alugados", "alocado", "alocada", "carro", "carros",
  "veiculo", "veiculos", "quanto", "fica", "ficam", "mes", "dia", "dias", "semana",
  "semanal", "mensal", "diario", "diaria", "valor", "preco", "voces", "tem", "ter",
  "quero", "queria", "gostaria", "alugar", "locar", "locacao", "periodo", "data",
  "datas", "ate", "entre", "ao", "outro", "outra", "escolher", "verificar", "equipe",
  "respondo", "logo", "mais", "oi", "ola", "bom", "boa", "tarde", "noite", "favor",
  "me", "te", "voce", "ele", "ela", "esse", "essa", "isso", "nao", "sim", "ta", "vai",
  "disponibilidade", "horario", "pode", "poderia", "saber", "dizer", "informar",
  "consulta", "consultar", "reservado", "reservada",
  "pessoas", "pessoa", "lugares", "lugar", "cabe", "cabem", "caber",
  "volta", "voltam", "voltar", "libera", "liberar", "quando", "quantos", "quantas",
  "hoje", "amanha", "depois", "semana", "vem",
  "mais", "conta", "somente", "noite", "noites", "grupo", "economico", "economica",
  "cotacao", "cotar", "barato", "barata", "opcao", "fazer", "gostaria", "preciso",
  "diarias", "caucao", "seguro", "pix", "especie", "incluso", "inclusa", "limitado", "livre",
  "condicionado", "grande", "pequeno", "pequena", "natal", "qual", "pede", "pedir",
  "segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo", "feira",
  "tarde", "manha", "pegaria", "pegar", "pego", "devolveria", "devolver", "devolvo", "devolve",
  "retirada", "devolucao", "horario", "busco", "buscar", "levar",
  // "vcs" é vocês. Sem isto, "qual carro vcs tem" vira um modelo chamado vcs.
  "vcs", "faz", "passa", "passar", "orcamento", "orcamentos",
  "manda", "mandar", "mande", "envia", "enviar", "envie", "pfv",
  // Conjugação e resto de conversa. Sem isto, "já viram o valor?" vira
  // um modelo chamado viram, e a frase pronta diz "não temos viram".
  "viram", "viu", "visto", "vendo", "vejo", "vemos", "veem",
  "vou", "vai", "vamos", "vao", "foram", "indo",
  "estou", "estamos", "estava", "estavam",
  "qui", "aqui", "ali",
  "retirar", "retira", "retiro", "retiram", "retirou",
  "midia", "cliente", "enviou", "enviaram",
  "total", "olha", "olhou", "olharam", "olhando",
  "pagou", "pagaram", "pagar", "pago",
  "recebi", "recebeu", "receberam", "receber",
  "confirma", "confirmei", "confirmaram", "confirmar",
  "disse", "disseram", "falou", "falaram",
  "posso", "podemos", "consigo", "consegue", "conseguem",
  "aguardo", "aguarda", "aguardando",
  "entendi", "entendido", "combinado", "perfeito", "beleza", "valeu",
  "obrigado", "obrigada", "ainda", "agora", "tambem", "entao", "momento",
  "legenda", "conteudo", "naturalmente", "trate", "sistema", "processou",
  // "pode ser o polo" nomeia o polo. "ser" não é modelo.
  "ser",
]);

export interface PerguntaDeFrota {
  q: string | null;
  inicio: string | null;
  fim: string | null;
  querPreco: boolean;
  querDisponibilidade: boolean;
  /** “para 5 pessoas” / “5 lugares”. Sem o número, a pergunta não é de lugares. */
  lugares: number | null;
  /** “quando volta” / “quando libera”. */
  querVolta: boolean;
  /** “2 dias” é duração da locação, não um dia de calendário. Não autoriza “disponível”. */
  duracaoDias: number | null;
  /** Citou um carro para alugar sem usar a palavra “disponível”. */
  citaCarro: boolean;
  /** “mais em conta”, “cotação”, “grupo econômico”. Não é nome de carro. */
  maisEmConta: boolean;
  /** “uma noite” = 1. Sozinha não é data de calendário. */
  noites: number | null;
  /** “ar-condicionado”. Sem o texto na ficha, a frase não atribui o opcional. */
  querAr: boolean;
  /** “de manhã” é o horário que a pessoa disse. A lista só conhece o dia. */
  querManha: boolean;
}

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function iso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function dataValida(ano: number, mes: number, dia: number): boolean {
  const d = new Date(ano, mes - 1, dia);
  return d.getFullYear() === ano && d.getMonth() === mes - 1 && d.getDate() === dia;
}

/** Ano omitido no passado vira o ano que vem. "28/11" em 23/11/2026 continua 2026. */
function completarData(dia: number, mes: number, ano: number | null, hoje: Date): string | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const informado = ano == null ? null : ano < 100 ? 2000 + ano : ano;
  let y = informado ?? hoje.getFullYear();
  if (!dataValida(y, mes, dia)) return null;
  if (informado == null) {
    const hoje0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const candidata = new Date(y, mes - 1, dia);
    if (candidata < hoje0) {
      y += 1;
      if (!dataValida(y, mes, dia)) return null;
    }
  }
  return iso(y, mes, dia);
}

function somarDias(hoje: Date, dias: number): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias);
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** “semana que vem” é a segunda a domingo seguintes. Nesta segunda, é a outra semana. */
function semanaQueVem(hoje: Date): [string, string] {
  const ateSegunda = (8 - hoje.getDay()) % 7 || 7;
  return [somarDias(hoje, ateSegunda), somarDias(hoje, ateSegunda + 6)];
}

function datasDaMensagem(texto: string, hoje: Date): string[] {
  const achadas: string[] = [];
  const re = /\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})(?:\s*[/\-.]\s*(\d{2,4}))?\b/g;
  for (const m of texto.matchAll(re)) {
    const isoData = completarData(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : null, hoje);
    if (isoData) achadas.push(isoData);
  }
  if (achadas.length > 0) return achadas;
  const n = semAcento(texto);
  if (/\bsemana d[eo] natal\b/.test(n)) return [...semanaDeNatal(hoje)];
  const relativas: string[] = [];
  if (/\bdepois de amanha\b/.test(n)) relativas.push(somarDias(hoje, 2));
  else if (/\bamanha\b/.test(n)) relativas.push(somarDias(hoje, 1));
  if (/\bhoje\b/.test(n)) relativas.push(somarDias(hoje, 0));
  const porExtenso = diasDaSemana(n, hoje);
  if (porExtenso.length > 0 || relativas.length > 0) return [...relativas, ...porExtenso];
  if (/\bsemana que vem\b/.test(n)) return [...semanaQueVem(hoje)];
  return achadas;
}

/** Sábado 12/12 + “segunda” = 14/12, a próxima segunda. “Hoje” não substitui o dia da semana. */
function diasDaSemana(texto: string, hoje: Date): string[] {
  const nomes: Array<[string, number]> = [
    ["domingo", 0],
    ["segunda", 1],
    ["terca", 2],
    ["quarta", 3],
    ["quinta", 4],
    ["sexta", 5],
    ["sabado", 6],
  ];
  const achados: Array<{ index: number; isoData: string }> = [];
  for (const [nome, dia] of nomes) {
    const re = new RegExp(`\\b(proxim[ao]\\s+)?${nome}(?:-feira)?\\b`, "g");
    for (const m of texto.matchAll(re)) {
      let delta = (dia - hoje.getDay() + 7) % 7;
      if (delta === 0 && m[1]) delta = 7;
      achados.push({ index: m.index ?? 0, isoData: somarDias(hoje, delta) });
    }
  }
  achados.sort((a, b) => a.index - b.index);
  return achados.map((a) => a.isoData);
}

/** Semana que contém 25/12: segunda a domingo. Se o Natal deste ano já passou, o do ano que vem. */
function semanaDeNatal(hoje: Date): [string, string] {
  let ano = hoje.getFullYear();
  const hoje0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  let natal = new Date(ano, 11, 25);
  if (natal < hoje0) {
    ano += 1;
    natal = new Date(ano, 11, 25);
  }
  const desdeSegunda = (natal.getDay() + 6) % 7;
  const inicio = new Date(ano, 11, 25 - desdeSegunda);
  const fim = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 6);
  return [
    iso(inicio.getFullYear(), inicio.getMonth() + 1, inicio.getDate()),
    iso(fim.getFullYear(), fim.getMonth() + 1, fim.getDate()),
  ];
}

function mesmoSaco(a: string, b: string): boolean {
  return a.split("").sort().join("") === b.split("").sort().join("");
}

/** Uma troca de letras vizinhas conta 1. "garnde" chega em "grande". */
function damerau(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let melhor = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        melhor = Math.min(melhor, dp[i - 2]![j - 2]! + 1);
      }
      dp[i]![j] = melhor;
    }
  }
  return dp[m]![n]!;
}

const TYPO_DE_PEDIDO = ["carro", "carros", "grande", "pequeno", "alugar", "locacao", "condicionado"];

/** "caroo", "garnde" e "lauagr" não são modelo. */
function eTypoDePedido(token: string): boolean {
  if (token.length >= 5 && (mesmoSaco(token, "alugar") || mesmoSaco(token, "locacao"))) return true;
  return TYPO_DE_PEDIDO.some((alvo) => alvo !== token && damerau(token, alvo) <= 1);
}

function somarIso(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return somarDias(new Date(ano ?? 1970, (mes ?? 1) - 1, dia ?? 1), dias);
}

function noitesDaMensagem(texto: string): number | null {
  const n = semAcento(texto);
  if (/\b(?:uma|1)\s+noites?\b/.test(n) || /\bpernoit/.test(n)) return 1;
  const m = n.match(/\b(\d{1,2})\s+noites?\b/);
  if (!m) return null;
  const noites = Number(m[1]);
  if (!Number.isInteger(noites) || noites < 1 || noites > 30) return null;
  return noites;
}

/** O enquadramento da mídia não é fala do cliente. O nome do carro sai da legenda. */
function semInstrucaoDeMidia(texto: string): string {
  return texto
    .replace(/\[[^\]]*M[ií]dia do cliente:[\s\S]*?\]/gi, " ")
    .replace(/\bLegenda do cliente:\s*/gi, " ")
    .replace(/\bConte[uú]do:\s*/gi, " ");
}

/**
 * Sobrou uma palavra que a frota não tem. Ela só vira "não temos X" se a
 * pessoa nomeou um carro: maiúscula no meio da frase, número, artigo
 * ("a saveiro") ou pedido de aluguel. "já viram o valor?" não nomeia carro.
 */
function pareceModeloPedido(texto: string, q: string): boolean {
  const tokens = tokensDoNome(q);
  if (tokens.length === 0) return false;
  const n = semAcento(texto);
  const originais = texto.match(/[\p{L}\p{N}]+/gu) ?? [];
  const primeiro = semAcento(originais[0] ?? "");
  const maiusculos = originais.filter((p) => /\p{Lu}/u.test(p));
  const pede =
    pedeCarroNaMensagem(texto) || /disponiv|livre|alugad|alocad|reserv/.test(n);
  for (const t of tokens) {
    if (/\d/.test(t)) return true;
    const cru = originais.find((p) => semAcento(p) === t);
    const maiusculoNoMeio = cru != null && /\p{Lu}/u.test(cru) && t !== primeiro;
    if (maiusculoNoMeio) return true;
    if (maiusculos.length >= 2 && cru != null && /\p{Lu}/u.test(cru)) return true;
    if (new RegExp(`\\b(?:a|o|um|uma)\\s+${t}\\b`).test(n)) return true;
    if (pede) return true;
  }
  return false;
}

function nomeDoCarro(texto: string): string | null {
  const semDatas = semInstrucaoDeMidia(texto).replace(
    /\b\d{1,2}\s*[/\-.]\s*\d{1,2}(?:\s*[/\-.]\s*\d{2,4})?\b/g,
    " ",
  );
  const tokens = semDatas.match(/[\p{L}\p{N}]+/gu) ?? [];
  const nomes: string[] = [];
  for (const token of tokens) {
    const chave = semAcento(token);
    if (PARADA.has(chave) || chave.length < 3 || eTypoDePedido(chave)) continue;
    nomes.push(token);
    if (nomes.length === 3) break;
  }
  if (nomes.length === 0) return null;
  return nomes.join(" ").slice(0, 80);
}

/** 1 a 20 pessoas ou lugares. “5 dias” não entra. */
function lugaresDaMensagem(texto: string): number | null {
  const n = semAcento(texto);
  const maisDe = n.match(/\bmais de\s+(\d{1,2})\s*(?:pessoas|pessoa|lugares|lugar)\b/);
  if (maisDe) {
    const num = Number(maisDe[1]) + 1;
    if (num >= 1 && num <= 20) return num;
  }
  const padroes = [
    /\b(\d{1,2})\s*(?:pessoas|pessoa|lugares|lugar)\b/,
    /\b(?:cabem|cabe)\s*(\d{1,2})\b/,
    /\b(?:para|pra)\s*(\d{1,2})\s*(?:pessoas|pessoa|lugares|lugar)\b/,
  ];
  for (const re of padroes) {
    const m = n.match(re);
    const num = m ? Number(m[1]) : NaN;
    if (Number.isInteger(num) && num >= 1 && num <= 20) return num;
  }
  return null;
}

/** 1 a 90 dias. “2 dias” não vira início e fim. */
function duracaoDiasDaMensagem(texto: string): number | null {
  const m = semAcento(texto).match(/\b(\d{1,3})\s*dias?\b/);
  if (!m) return null;
  const dias = Number(m[1]);
  if (!Number.isInteger(dias) || dias < 1 || dias > 90) return null;
  return dias;
}

function pedeCarroNaMensagem(texto: string): boolean {
  return /\b(?:tem|quero|queria|gostaria|alugar|aluga|locar|loca|locacao|carro|carros|veiculo|veiculos|categoria|reserva|reservar)\b/.test(
    semAcento(texto),
  );
}

export function lerPerguntaDeFrota(texto: string, hoje: Date): PerguntaDeFrota | null {
  const q = nomeDoCarro(texto);
  const datas = datasDaMensagem(texto, hoje);
  const ordenadas = [...datas].sort();
  const inicio = ordenadas[0] ?? null;
  const noites = noitesDaMensagem(texto);
  const fim =
    ordenadas.length >= 2
      ? ordenadas[ordenadas.length - 1]!
      : inicio && noites != null
        ? somarIso(inicio, noites)
        : inicio;
  const n = semAcento(texto);
  const lugares = lugaresDaMensagem(texto);
  const querVolta = /\b(?:volta|voltam|voltar|libera|liberar)\b/.test(n);
  const querDisponibilidade =
    datas.length > 0 || /disponiv|livre|alugad|alocad|reserv/.test(n);
  const querPreco = /quanto|valor|preco|mensal|semanal|diari/.test(n) || /\bmes\b/.test(n);
  const duracaoDias = duracaoDiasDaMensagem(texto);
  const maisEmConta = /\b(?:mais em conta|em conta|mais barat\w*|economic\w*|cotacao|cotar)\b/.test(n);
  const citaCarro = Boolean(q) && (duracaoDias != null || pedeCarroNaMensagem(texto) || maisEmConta);
  const pedeCarro = pedeCarroNaMensagem(texto);
  const pedeOQueTem = !q && pedeCarro && querDisponibilidade;
  const pedeLista =
    maisEmConta ||
    noites != null ||
    pedeOQueTem ||
    (!q && diasDaSemana(n, hoje).length > 0) ||
    (!q && datas.length > 0 && pedeCarro);
  const querAr = /\bar-condicionado\b|\bar condicionado\b/.test(n);
  const querManha = /\b(?:de manha|pela manha|periodo da manha)\b/.test(n);
  if (!q && lugares == null && !querVolta && !pedeLista) return null;
  if (!querDisponibilidade && !querPreco && lugares == null && !querVolta && !citaCarro && !pedeLista) return null;
  return {
    q,
    inicio,
    fim,
    querPreco,
    querDisponibilidade,
    lugares,
    querVolta,
    duracaoDias,
    citaCarro,
    maisEmConta,
    noites,
    querAr,
    querManha,
  };
}

function tokensDoNome(q: string): string[] {
  const tokens: string[] = [];
  const vistos = new Set<string>();
  for (const bruto of q.split(/\s+/)) {
    const t = semAcento(bruto).replace(/[^\p{L}\p{N}]/gu, "");
    if (t.length < 3 || PARADA.has(t) || vistos.has(t)) continue;
    vistos.add(t);
    tokens.push(t);
  }
  return tokens;
}

/** Último token do que a pessoa falou. "Fita ARGO" busca ARGO, não a frase com o erro. */
function tokenDeBusca(q: string): string {
  const pedacos = q.split(/\s+/);
  for (let i = pedacos.length - 1; i >= 0; i -= 1) {
    const bruto = pedacos[i] ?? "";
    const t = semAcento(bruto).replace(/[^\p{L}\p{N}]/gu, "");
    if (t.length >= 3 && !PARADA.has(t)) return bruto.replace(/[^\p{L}\p{N}]/gu, "");
  }
  return q.slice(0, 80);
}

function casaNaFrota(item: OfertaItem, q: string): boolean {
  const tokens = tokensDoNome(q);
  if (tokens.length === 0) return false;
  const ultimo = tokens[tokens.length - 1]!;
  const relevantes = tokens.filter((t) => t.length >= 4 || t === ultimo);
  const alvo = ` ${semAcento(`${item.marca ?? ""} ${item.modelo}`)} `;
  return relevantes.some((t) => alvo.includes(` ${t} `));
}

/**
 * A busca com `q` pode voltar vazia porque a pessoa errou o nome ("Fita ARGO").
 * A lista sem filtro é a página de ofertas. Sem o token ali, o carro não está na frota.
 */
async function conferirNaFrota(
  admin: SupabaseClient,
  orgId: string,
  q: string,
  deps: { fetchFn?: typeof fetch },
): Promise<{ ok: true; itens: OfertaItem[] } | { ok: false }> {
  const tokens = tokensDoNome(q);
  if (tokens.length === 0) return { ok: true, itens: [] };
  const filtrada = await listarOferta(admin, orgId, deps, { visao: "todos", q: tokenDeBusca(q) });
  if (!filtrada.ok) return { ok: false };
  const naFiltrada = filtrada.itens.filter((item) => casaNaFrota(item, q));
  if (naFiltrada.length > 0) return { ok: true, itens: naFiltrada };
  const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
  if (!lista.ok) return { ok: false };
  return { ok: true, itens: lista.itens.filter((item) => casaNaFrota(item, q)) };
}

function qDaFrota(q: string, itens: OfertaItem[]): string {
  const modelos = [...new Set(itens.map((item) => item.modelo))];
  if (modelos.length === 1 && modelos[0]) return modelos[0];
  return tokenDeBusca(q);
}

function textoDasTarifas(item: {
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  km_limitado?: KmLimitado;
  pacote_horas?: PacoteHoras;
}): string {
  const partes: string[] = [];
  if (item.valor_diario != null) partes.push(`Diária ${reais(item.valor_diario)}`);
  if (item.valor_semanal != null) partes.push(`Semanal ${reais(item.valor_semanal)}`);
  if (item.valor_mensal != null) partes.push(`Mensal ${reais(item.valor_mensal)}`);
  const limitado = textoDoKmLimitado(item.km_limitado);
  if (limitado) partes.push(limitado);
  const pacote = textoDoPacote(item.pacote_horas);
  if (pacote) partes.push(pacote);
  if (partes.length === 0) return "";
  return ` ${partes.join(". ")}.`;
}

function textoDoKmLimitado(plano: KmLimitado | undefined): string | null {
  if (!plano) return null;
  const bits: string[] = [];
  if (plano.valor_diario != null) bits.push(`diária ${reais(plano.valor_diario)}`);
  if (plano.valor_semanal != null) bits.push(`semanal ${reais(plano.valor_semanal)}`);
  if (plano.valor_mensal != null) bits.push(`mensal ${reais(plano.valor_mensal)}`);
  if (plano.km_inclusos != null) {
    const por = plano.periodo === "SEMANA" ? "por semana" : plano.periodo === "MES" ? "por mês" : "por dia";
    bits.push(`${plano.km_inclusos} km ${por}`);
  }
  if (plano.km_a_mais != null) bits.push(`km a mais ${reais(plano.km_a_mais)}`);
  if (bits.length === 0) return null;
  return `Com limite de km: ${bits.join(", ")}`;
}

function textoDoPacote(plano: PacoteHoras | undefined): string | null {
  if (!plano || plano.valor == null) return null;
  const bits = [`Pacote de ${plano.horas ?? "?"} h ${reais(plano.valor)}`];
  if (plano.km_inclusos != null) bits.push(`${plano.km_inclusos} km inclusos`);
  if (plano.km_a_mais != null) bits.push(`km a mais ${reais(plano.km_a_mais)}`);
  return bits.join(", ");
}

function reais(n: number): string {
  const fixo = n.toFixed(2);
  const ponto = fixo.indexOf(".");
  const inteiro = fixo.slice(0, ponto);
  const frac = fixo.slice(ponto + 1);
  const mil = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${mil},${frac}`;
}

function diaBr(isoData: string): string {
  const [ano, mes, dia] = isoData.split("-");
  return `${dia}/${mes}/${ano}`;
}

function periodo(inicio: string, fim: string): string {
  if (inicio === fim) return `no dia ${diaBr(inicio)}`;
  return `de ${diaBr(inicio)} a ${diaBr(fim)}`;
}

function nomesDasAlternativas(itens: AlternativaDeFrota[]): string {
  return itens
    .map((item) => {
      const precos = [
        item.valor_diario != null ? `${reais(item.valor_diario)}/dia` : null,
        item.valor_semanal != null ? `${reais(item.valor_semanal)}/semana` : null,
        item.valor_mensal != null ? `${reais(item.valor_mensal)}/mês` : null,
      ].filter((p): p is string => Boolean(p));
      return precos.length > 0 ? `${item.modelo} (${precos.join(", ")})` : item.modelo;
    })
    .join("; ");
}

export function fraseDaDisponibilidade(
  pergunta: PerguntaDeFrota,
  resultado: ResultadoDisponibilidade,
): string {
  const quando =
    pergunta.inicio && pergunta.fim ? periodo(pergunta.inicio, pergunta.fim) : "nesse período";
  if (!resultado.ok || resultado.situacao === "consulta_indisponivel") {
    return (
      `A consulta ao Frotas sobre ${pergunta.q} ${quando} não voltou sim nem não. ` +
      "Aí pode dizer que vai verificar com a equipe, com as datas já ditas."
    );
  }
  if (resultado.situacao === "disponivel") {
    const preco = resultado.preco != null ? ` O valor informado é ${reais(resultado.preco)}.` : "";
    return (
      `Consulta ao Frotas desta mensagem: ${pergunta.q} está disponível ${quando}.${preco} ` +
      "Responda agora que está disponível. Não diga que vai verificar com a equipe."
    );
  }
  const outros = nomesDasAlternativas(resultado.alternativas);
  const oferta = outros
    ? `Ofereça só estes: ${outros}.`
    : "A frota não apontou outro carro. Não invente um modelo.";
  const volta =
    resultado.volta_em != null ? ` Volta em ${diaBr(resultado.volta_em)}.` : "";
  return (
    `Consulta ao Frotas desta mensagem: ${pergunta.q} não está disponível ${quando}.${volta} ` +
    `Responda agora que não está disponível e pergunte se a pessoa quer escolher outro. ${oferta} ` +
    "Não diga que vai verificar com a equipe."
  );
}

export function fraseDosLugares(
  lugares: number,
  resultado: ResultadoOferta,
): string {
  if (!resultado.ok || resultado.itens.length === 0) {
    return (
      `A consulta de carro para ${lugares} pessoas não voltou frota. ` +
      "Não invente um modelo. Aí pode dizer que vai verificar com a equipe."
    );
  }
  const comNumero = resultado.itens.filter((item) => item.lugares != null);
  if (comNumero.length === 0) {
    return (
      `A ficha não trouxe quantos lugares. Não invente um carro para ${lugares} pessoas. ` +
      "Aí pode dizer que vai verificar com a equipe."
    );
  }
  const cabem = comNumero.filter((item) => (item.lugares ?? 0) >= lugares);
  if (cabem.length === 0) {
    const veio = comNumero
      .map((item) => `${item.modelo} (${item.lugares} lugares)`)
      .join("; ");
    return (
      `Nenhum carro devolvido cabe ${lugares} pessoas. Os que vieram: ${veio}. Não invente outro.`
    );
  }
  const linhas = cabem.slice(0, 4).map((item) => `${item.modelo} (${item.lugares} lugares)`);
  return (
    `Para ${lugares} pessoas a gestão devolveu: ${linhas.join("; ")}. ` +
    "Fale só estes. Não diga que vai verificar com a equipe."
  );
}

export function fraseDaVolta(q: string | null, resultado: ResultadoOferta): string {
  const quem = q ?? "o carro";
  if (!resultado.ok || resultado.itens.length === 0) {
    return (
      `A consulta de quando ${quem} volta não trouxe data. ` +
      "Não invente o dia. Aí pode dizer que vai verificar com a equipe."
    );
  }
  const comData = resultado.itens.filter((item) => item.volta_em != null);
  if (comData.length === 0) {
    return (
      `A ficha não trouxe o dia em que ${quem} volta. Não invente a data. ` +
      "Aí pode dizer que vai verificar com a equipe."
    );
  }
  const linhas = comData
    .slice(0, 4)
    .map((item) => `${item.modelo} volta em ${diaBr(item.volta_em!)}`);
  return (
    `A gestão devolveu a volta: ${linhas.join("; ")}. ` +
    "Fale só essa data. Não diga que vai verificar com a equipe."
  );
}

function diasEntre(inicio: string, fim: string): number | null {
  const [ai, mi, di] = inicio.split("-").map(Number);
  const [af, mf, df] = fim.split("-").map(Number);
  if (!ai || !mi || !di || !af || !mf || !df) return null;
  const a = Date.UTC(ai, mi - 1, di);
  const b = Date.UTC(af, mf - 1, df);
  if (b < a) return null;
  return Math.round((b - a) / 86400000);
}

function precoDoItem(item: OfertaItem, pedido: string, dias: number | null = null): string | null {
  const pedeMes = /\bmes\b|mensal/.test(pedido);
  if (pedeMes) {
    return item.valor_mensal != null ? `${reais(item.valor_mensal)} no mês` : null;
  }
  if (/semanal/.test(pedido)) {
    return item.valor_semanal != null ? `${reais(item.valor_semanal)} na semana` : null;
  }
  if (
    dias != null &&
    dias >= 1 &&
    dias < 28 &&
    item.valor_diario != null
  ) {
    const total = Math.round(item.valor_diario * dias * 100) / 100;
    const diarias = dias === 1 ? "1 diária" : `${dias} diárias`;
    return `${reais(item.valor_diario)} por dia, ${diarias}, ${reais(total)}`;
  }
  if (/diari/.test(pedido)) {
    return item.valor_diario != null ? `${reais(item.valor_diario)} por dia` : null;
  }
  if (item.valor_mensal != null) return `${reais(item.valor_mensal)} no mês`;
  if (item.valor_diario != null) return `${reais(item.valor_diario)} por dia`;
  if (item.valor_semanal != null) return `${reais(item.valor_semanal)} na semana`;
  return null;
}

export function fraseDoPreco(q: string, pedido: string, resultado: ResultadoOferta): string {
  if (!resultado.ok || resultado.itens.length === 0) {
    return (
      `A consulta de preço da ${q} no Frotas não voltou valor. ` +
      "Não invente número. Aí pode dizer que vai verificar com a equipe."
    );
  }
  const n = semAcento(pedido);
  const linhas = resultado.itens.slice(0, 4).map((item) => {
    const valor = precoDoItem(item, n);
    return valor ? `${item.modelo}: ${valor}` : `${item.modelo}: a ficha não trouxe esse valor`;
  });
  return (
    `Consulta ao Frotas desta mensagem, preço de ${q}: ${linhas.join("; ")}. ` +
    "Fale só o valor que veio. Campo vazio não vira número. Não diga que vai verificar com a equipe."
  );
}

/**
 * Uma parte da pergunta. `fala` é o que o cliente pode ler, já fechada pela
 * gestão. `null` significa que o número não veio — aí quem escreve é o modelo,
 * com a `instrucao`, e a resposta inteira deixa de sair sem ele.
 */
interface ParteDaPergunta {
  instrucao: string;
  fala: string | null;
  /** Fato de frota. Sai para o cliente mesmo com o modo misto desligado. */
  falaObrigatoria?: boolean;
}

export interface ResolucaoDaFrota {
  /** O que o modelo lia antes. Vazio quando a mensagem não é de carro. */
  instrucao: string;
  /**
   * Texto para o cliente. Só existe quando TODAS as partes perguntadas fecharam
   * na gestão e a locadora ligou a resposta direta. Facejus e quem atende na
   * mão ficam com fala nula: o modelo continua escrevendo.
   */
  fala: string | null;
  /**
   * Ferramentas cuja consulta desta mensagem já devolveu um fato.
   * O turno tira essas ferramentas da IA para ela não buscar de novo.
   */
  jaConsultadas: string[];
}

function fechar(partes: ParteDaPergunta[]): { instrucao: string; fala: string | null; falaObrigatoria: boolean } {
  const instrucao = partes.map((p) => p.instrucao).filter((t) => t !== "").join("\n");
  const obrigatorias = partes.filter((p) => p.falaObrigatoria && p.fala);
  if (obrigatorias.length > 0) {
    const falas = partes.map((p) => p.fala).filter((f): f is string => Boolean(f));
    return { instrucao, fala: falas.join("\n\n"), falaObrigatoria: true };
  }
  if (partes.length === 0 || partes.some((p) => p.fala === null)) {
    return { instrucao, fala: null, falaObrigatoria: false };
  }
  return { instrucao, fala: partes.map((p) => p.fala).join("\n\n"), falaObrigatoria: false };
}

/** Alugado ou reservado ainda ocupa a retirada. Volta no próprio dia conta. Volta anterior libera. */
export function carroOcupadoNoDia(item: OfertaItem, inicio: string | null): boolean {
  const fora = item.status === "ALUGADO" || item.status === "RESERVADO";
  if (!fora) return false;
  if (!inicio || !item.volta_em || item.volta_em >= "9999-01-01") return true;
  return item.volta_em >= inicio;
}

export interface OpcaoDeFrota {
  modelo: string;
  papel: "livre" | "libera";
  volta: string | null;
  valor_diario: number | null;
}

function distanciaDePreco(item: OfertaItem, referencia: number | null): number {
  if (referencia == null || item.valor_diario == null) return Number.POSITIVE_INFINITY;
  return Math.abs(item.valor_diario - referencia);
}

/**
 * A lista inteira já está na mão (dezenas de carros, não milhares).
 * Livre para a retirada entra como opção. Se ninguém está livre antes
 * do dia pedido, entram os que liberam, do mais cedo ao mais tarde.
 * Modelo de fora da lista não passa.
 */
export function opcoesDaLista(
  lista: readonly OfertaItem[],
  inicio: string | null,
  excluir: (item: OfertaItem) => boolean,
  referencia: { valor_diario: number | null; lugares: number | null } | null = null,
): OpcaoDeFrota[] {
  const outros = lista.filter((item) => item.modelo.trim() !== "" && !excluir(item));
  const livres = outros.filter((item) => !carroOcupadoNoDia(item, inicio));
  const pool =
    referencia?.lugares != null
      ? livres.filter((item) => item.lugares != null && Math.abs(item.lugares - referencia.lugares!) <= 1)
      : livres;
  const base = pool.length > 0 ? pool : livres;
  const porParecido = [...base].sort((a, b) => {
    const da = distanciaDePreco(a, referencia?.valor_diario ?? null);
    const db = distanciaDePreco(b, referencia?.valor_diario ?? null);
    if (da !== db) return da - db;
    return (a.valor_diario ?? Number.POSITIVE_INFINITY) - (b.valor_diario ?? Number.POSITIVE_INFINITY);
  });
  if (porParecido.length > 0) {
    return porParecido.slice(0, 3).map((item) => ({
      modelo: item.modelo,
      papel: "livre" as const,
      volta: item.volta_em,
      valor_diario: item.valor_diario,
    }));
  }
  const comVolta = outros
    .filter((item) => item.volta_em != null && item.volta_em < "9999-01-01")
    .sort((a, b) => (a.volta_em ?? "").localeCompare(b.volta_em ?? ""));
  return comVolta.slice(0, 3).map((item) => ({
    modelo: item.modelo,
    papel: "libera" as const,
    volta: item.volta_em,
    valor_diario: item.valor_diario,
  }));
}

function textoDasOpcoes(opcoes: readonly OpcaoDeFrota[], inicio: string | null): string {
  if (opcoes.length === 0) return "";
  if (opcoes.every((opcao) => opcao.papel === "libera")) {
    const linhas = opcoes.map((opcao, i) =>
      i === 0
        ? `O primeiro a liberar é ${opcao.modelo}, em ${diaBr(opcao.volta!)}`
        : `${opcao.modelo} libera em ${diaBr(opcao.volta!)}`,
    );
    const antes = inicio ? ` antes de ${diaBr(inicio)}` : "";
    return ` Nenhum outro livre${antes}. ${linhas.join("; ")}.`;
  }
  const linhas = opcoes.map((opcao) => {
    const preco = opcao.valor_diario != null ? ` (${reais(opcao.valor_diario)}/dia)` : "";
    const quando = inicio ? ` para ${diaBr(inicio)}` : "";
    return `${opcao.modelo}${preco}${quando}`;
  });
  return ` Opções na frota: ${linhas.join("; ")}.`;
}

function parteNaoTem(q: string, opcoes: readonly OpcaoDeFrota[] = [], inicio: string | null = null): ParteDaPergunta {
  const fala = `Não temos ${q} na frota.${textoDasOpcoes(opcoes, inicio)}`;
  return {
    instrucao: `${fala} Não invente modelo fora das opções. Não diga que está disponível.`,
    fala,
    falaObrigatoria: true,
  };
}

function parteFrotaMuda(q: string): ParteDaPergunta {
  const fala = "Não consegui consultar a frota agora. Vou passar para a equipe.";
  return {
    instrucao: `A consulta da frota sobre ${q} não voltou. ${fala} Não confirme o carro e não diga que está disponível.`,
    fala,
    falaObrigatoria: true,
  };
}

function parteSemDatasComFrota(itens: OfertaItem[]): ParteDaPergunta {
  const alugados = itens.filter((item) => item.status === "ALUGADO" || item.status === "RESERVADO");
  const livres = itens.filter((item) => item.status !== "ALUGADO" && item.status !== "RESERVADO");
  if (livres.length === 0) {
    const linhas = alugados.slice(0, 4).map((item) => {
      const verbo = item.status === "RESERVADO" ? "está reservado" : "está alugado";
      const volta = item.volta_em ? ` Volta em ${diaBr(item.volta_em)}.` : "";
      return `${item.modelo} ${verbo}.${volta}`;
    });
    const fala = linhas.join(" ");
    return {
      instrucao: `${fala} Não diga que está disponível. Não ofereça este carro para retirar agora.`,
      fala,
      falaObrigatoria: true,
    };
  }
  const nomes = [...new Set(livres.map((item) => item.modelo))].slice(0, 4).join(", ");
  const fala = `Temos ${nomes}. Para ver se fica livre, me fala o dia de início e o dia de fim.`;
  return {
    instrucao: `${fala} Não diga que está disponível antes dessas datas. Use só o nome que a frota devolveu.`,
    fala,
    falaObrigatoria: true,
  };
}

function parteDisponibilidade(
  pergunta: PerguntaDeFrota,
  resultado: ResultadoDisponibilidade,
): ParteDaPergunta {
  const instrucao = fraseDaDisponibilidade(pergunta, resultado);
  const quando =
    pergunta.inicio && pergunta.fim ? periodo(pergunta.inicio, pergunta.fim) : "nesse período";
  if (!resultado.ok || resultado.situacao === "consulta_indisponivel" || !pergunta.q) {
    const fala = `Não consegui ver se ${pergunta.q ?? "o carro"} fica livre ${quando}. Vou passar para a equipe.`;
    return {
      instrucao: `${instrucao} ${fala} Não diga que está disponível.`,
      fala,
      falaObrigatoria: true,
    };
  }
  if (resultado.situacao === "disponivel") {
    const tarifas = textoDasTarifas(resultado);
    const preco = tarifas || (resultado.preco != null ? ` O valor é ${reais(resultado.preco)}.` : "");
    return { instrucao, fala: `${pergunta.q} está disponível ${quando}.${preco}`, falaObrigatoria: true };
  }
  const outros = nomesDasAlternativas(resultado.alternativas);
  const oferta = outros
    ? `Posso te oferecer: ${outros}.`
    : "Não tenho outro carro nesse período.";
  const volta = resultado.volta_em != null ? ` Volta em ${diaBr(resultado.volta_em)}.` : "";
  return {
    instrucao,
    fala: `${pergunta.q} não está disponível ${quando}.${volta} ${oferta}`,
    falaObrigatoria: true,
  };
}

function partePrecoDaCotacao(q: string, resultado: ResultadoCotacao): ParteDaPergunta {
  if (!resultado.ok) {
    return {
      instrucao:
        `A cotação de ${q} no Frotas não voltou. Não invente número. Aí pode dizer que vai verificar com a equipe.`,
      fala: null,
    };
  }
  const fala = textoDaCotacao(resultado);
  return { instrucao: fala, fala };
}

function partePreco(
  q: string,
  pedido: string,
  resultado: ResultadoOferta,
  dias: number | null = null,
): ParteDaPergunta {
  const instrucao = fraseDoPreco(q, pedido, resultado);
  if (!resultado.ok || resultado.itens.length === 0) return { instrucao, fala: null };
  const n = semAcento(pedido);
  const linhas: string[] = [];
  for (const item of resultado.itens.slice(0, 4)) {
    const valor = precoDoItem(item, n, dias);
    if (!valor) return { instrucao, fala: null };
    linhas.push(`${item.modelo}: ${valor}`);
  }
  return { instrucao, fala: `Sobre ${q}: ${linhas.join("; ")}.` };
}

function linhaDeLugar(item: OfertaItem): string {
  const base = `${item.modelo} (${item.lugares} lugares)`;
  if (item.status !== "ALUGADO" && item.status !== "RESERVADO") return base;
  const verbo = item.status === "RESERVADO" ? "reservado" : "alugado";
  const quando =
    item.volta_em && item.volta_em < "9999-01-01" ? `, libera em ${diaBr(item.volta_em)}` : "";
  return `${base}, ${verbo}${quando}`;
}

function parteLugares(lugares: number, resultado: ResultadoOferta): ParteDaPergunta {
  const instrucao = fraseDosLugares(lugares, resultado);
  if (!resultado.ok || resultado.itens.length === 0) return { instrucao, fala: null };
  const comNumero = resultado.itens.filter((item) => item.lugares != null);
  if (comNumero.length === 0) return { instrucao, fala: null };
  const cabem = comNumero.filter((item) => (item.lugares ?? 0) >= lugares);
  if (cabem.length === 0) {
    const veio = comNumero.map((item) => `${item.modelo} (${item.lugares} lugares)`).join("; ");
    return { instrucao, fala: `Nenhum carro da lista cabe ${lugares} pessoas. Os que vieram: ${veio}.` };
  }
  const linhas = cabem.slice(0, 4).map((item) => linhaDeLugar(item));
  return { instrucao, fala: `Para ${lugares} pessoas: ${linhas.join("; ")}.` };
}

function parteVolta(q: string | null, resultado: ResultadoOferta): ParteDaPergunta {
  const instrucao = fraseDaVolta(q, resultado);
  if (!resultado.ok || resultado.itens.length === 0) return { instrucao, fala: null };
  const comData = resultado.itens.filter((item) => item.volta_em != null);
  if (comData.length === 0) return { instrucao, fala: null };
  const linhas = comData.slice(0, 4).map((item) => `${item.modelo} volta em ${diaBr(item.volta_em!)}`);
  return { instrucao, fala: `${linhas.join("; ")}.` };
}

function dataSolta(v: string | null): string | null {
  if (!v) return null;
  const isoDia = v.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoDia?.[1]) return isoDia[1];
  const br = v.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!br) return null;
  return iso(Number(br[3]), Number(br[2]), Number(br[1]));
}

function locacaoEstaAtiva(status: string | null): boolean {
  const n = semAcento(status ?? "");
  return n === "ativo" || n === "ativa" || n === "vigente" || n === "em andamento";
}

/** Contrato ativo da placa. 404 = ninguém com essa placa. Falha de rede não libera o carro. */
async function terminoAbertoDaPlaca(
  admin: SupabaseClient,
  orgId: string,
  placa: string,
  deps: { fetchFn?: typeof fetch },
): Promise<{ ok: true; termino: string | null } | { ok: false }> {
  const quem = await lookupLocatario(admin, orgId, { placa }, deps);
  if (!quem.ok) {
    if (quem.codigo === "nao_encontrado") return { ok: true, termino: null };
    return { ok: false };
  }
  const locs = await consultarLocacao(admin, orgId, quem.locatario_id, deps);
  if (!locs.ok) return { ok: false };
  const alvo = placa.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const termos: string[] = [];
  let ativoSemData = false;
  for (const loc of locs.itens) {
    if (!locacaoEstaAtiva(loc.status)) continue;
    const placaLoc = (loc.placa ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (placaLoc && placaLoc !== alvo) continue;
    const fim = dataSolta(loc.termino);
    if (fim) termos.push(fim);
    else ativoSemData = true;
  }
  if (termos.length === 0 && ativoSemData) return { ok: true, termino: "9999-12-31" };
  termos.sort();
  return { ok: true, termino: termos.at(-1) ?? null };
}

type Bloqueio =
  | { tipo: "seguir" }
  | { tipo: "alugado"; volta: string | null }
  | { tipo: "sem_consulta" };

/**
 * O carro que a frase vai citar. Status ALUGADO bloqueia. Placa com contrato
 * ativo bloqueia mesmo se o status da lista disser disponível. Volta no dia
 * da retirada ainda ocupa a tarde — só libera se a volta é antes do início.
 */
async function bloqueioParaRetirada(
  admin: SupabaseClient,
  orgId: string,
  item: OfertaItem,
  inicio: string | null,
  deps: { fetchFn?: typeof fetch },
): Promise<Bloqueio> {
  let volta = item.volta_em;
  let temContrato = false;
  if (item.placa) {
    const contrato = await terminoAbertoDaPlaca(admin, orgId, item.placa, deps);
    if (!contrato.ok) return { tipo: "sem_consulta" };
    if (contrato.termino) {
      temContrato = true;
      if (!volta || contrato.termino > volta) volta = contrato.termino;
    }
  }
  const statusFora = item.status === "ALUGADO" || item.status === "RESERVADO";
  if (!inicio) {
    if (statusFora || temContrato) return { tipo: "alugado", volta };
    return { tipo: "seguir" };
  }
  if ((statusFora || temContrato) && (!volta || volta >= inicio)) {
    return { tipo: "alugado", volta };
  }
  return { tipo: "seguir" };
}

function voltaFalada(volta: string | null): string {
  if (!volta || volta >= "9999-01-01") return "";
  return ` Volta em ${diaBr(volta)}.`;
}

async function opcoesDoCatalogo(
  admin: SupabaseClient,
  orgId: string,
  deps: { fetchFn?: typeof fetch },
  inicio: string | null,
  excluir: (item: OfertaItem) => boolean,
  referencia: OfertaItem | null,
): Promise<OpcaoDeFrota[]> {
  const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
  if (!lista.ok) return [];
  return opcoesDaLista(lista.itens, inicio, excluir, referencia);
}

function parteAlugadoConfirmado(
  modelo: string,
  volta: string | null,
  opcoes: readonly OpcaoDeFrota[] = [],
  inicio: string | null = null,
): ParteDaPergunta {
  const libera = volta && volta < "9999-01-01" ? ` Libera em ${diaBr(volta)}.` : "";
  const fala = `Temos ${modelo}, mas está alugado.${libera}${textoDasOpcoes(opcoes, inicio)}`;
  return {
    instrucao: `${fala} Não diga que está disponível. Não cite carro fora das opções.`,
    fala,
    falaObrigatoria: true,
  };
}

async function parteCotacao(
  admin: SupabaseClient,
  orgId: string,
  pergunta: PerguntaDeFrota,
  deps: { fetchFn?: typeof fetch },
): Promise<ParteDaPergunta> {
  const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
  if (!lista.ok) return parteFrotaMuda("a lista");
  if (lista.itens.length === 0) {
    return {
      instrucao: "A lista da frota voltou vazia. Não invente modelo.",
      fala: "Não tenho veículo na lista da frota.",
      falaObrigatoria: true,
    };
  }
  const ordenados = [...lista.itens].sort((a, b) => {
    if (a.valor_diario == null) return 1;
    if (b.valor_diario == null) return -1;
    return a.valor_diario - b.valor_diario;
  });
  const alugados: string[] = [];
  const pulados: string[] = [];
  let consultaFalhou = false;
  for (const item of ordenados.slice(0, 8)) {
    const bloqueio = await bloqueioParaRetirada(admin, orgId, item, pergunta.inicio, deps);
    const placaMuda = bloqueio.tipo === "sem_consulta";
    const alugadoPelaLista = item.status === "ALUGADO" || item.status === "RESERVADO";
    if (bloqueio.tipo === "alugado" || (placaMuda && alugadoPelaLista)) {
      const volta = bloqueio.tipo === "alugado" ? bloqueio.volta : item.volta_em;
      const linha = `${item.modelo} está alugado.${voltaFalada(volta)}`.trim();
      if (alugados.length < 2) alugados.push(linha);
      if (pulados.length < 1) pulados.push(linha);
      continue;
    }
    if (pergunta.inicio && pergunta.fim) {
      const disp = await consultarDisponibilidade(
        admin,
        orgId,
        { inicio: pergunta.inicio, fim: pergunta.fim, q: item.modelo },
        deps,
      );
      if (!disp.ok || disp.situacao === "consulta_indisponivel") {
        consultaFalhou = true;
        continue;
      }
      if (disp.situacao === "disponivel" && carroOcupadoNoDia(item, pergunta.inicio)) {
        const linha = `${item.modelo} está alugado.${voltaFalada(item.volta_em)}`.trim();
        if (alugados.length < 2) alugados.push(linha);
        if (pulados.length < 1) pulados.push(linha);
        continue;
      }
      if (disp.situacao !== "disponivel") {
        if (alugados.length < 2) {
          alugados.push(`${item.modelo} não está livre nesse período.${voltaFalada(disp.volta_em)}`.trim());
        }
        continue;
      }
      const preco = disp.preco ?? item.valor_diario;
      const precoTxt = preco != null ? ` Diária ${reais(preco)}.` : "";
      const quando = `de ${diaBr(pergunta.inicio)} a ${diaBr(pergunta.fim)}`;
      const aviso = pulados.length > 0 ? ` ${pulados[0]}` : "";
      const fala = pergunta.maisEmConta
        ? `O mais em conta livre ${quando} é ${item.modelo}.${precoTxt}${aviso}`
        : `${item.modelo} está livre ${quando}.${precoTxt}${aviso}`;
      return {
        instrucao: `${fala} Não troque o dia por hoje. Não cite carro fora dessa frase.`,
        fala,
        falaObrigatoria: true,
      };
    }
    const precoTxt = item.valor_diario != null ? ` Diária ${reais(item.valor_diario)}.` : "";
    const fala =
      `O mais em conta na lista, fora os alugados, é ${item.modelo}.${precoTxt} ` +
      "Me fala o dia de retirada e o de devolução para eu ver se fica livre.";
    return {
      instrucao: `${fala} Não diga que está disponível e não invente outro modelo.`,
      fala,
      falaObrigatoria: true,
    };
  }
  if (consultaFalhou && pergunta.inicio) return parteDoPeriodo(lista.itens, pergunta);
  const quando =
    pergunta.inicio && pergunta.fim ? ` de ${diaBr(pergunta.inicio)} a ${diaBr(pergunta.fim)}` : "";
  const extra = alugados.length > 0 ? ` ${alugados.join(" ")}` : "";
  const fala = `Não tenho carro livre${quando} na frota.${extra}`;
  return {
    instrucao: `${fala} Não invente modelo e não diga que a retirada é hoje.`,
    fala,
    falaObrigatoria: true,
  };
}

function temAr(item: OfertaItem): boolean {
  const texto = semAcento(item.opcionais ?? "");
  return /\bar\b/.test(texto) && texto.includes("condicion");
}

/**
 * Dia pedido, sem modelo. Livre naquele dia entra na frente.
 * Quem ainda está alugado entra pela data em que libera, a mais cedo primeiro.
 * Ar-condicionado só se a ficha escreveu. A manhã não cria outro estoque.
 */
function parteDoPeriodo(
  itens: OfertaItem[],
  pergunta: PerguntaDeFrota,
  preferido: string | null = null,
): ParteDaPergunta {
  const inicio = pergunta.inicio ?? "";
  const fim = pergunta.fim ?? inicio;
  const manha = pergunta.querManha ? ", de manhã" : "";
  const cabeca = inicio === fim ? `No dia ${diaBr(inicio)}${manha}` : `De ${diaBr(inicio)} a ${diaBr(fim)}${manha}`;
  let base = itens;
  let avisoAr = "";
  if (pergunta.querAr) {
    const comAr = base.filter(temAr);
    if (comAr.length > 0) base = comAr;
    else avisoAr = " A ficha não diz quais têm ar-condicionado.";
  }
  if (pergunta.lugares != null) {
    const comNumero = base.filter((item) => item.lugares != null);
    const cabem = comNumero.filter((item) => (item.lugares ?? 0) >= (pergunta.lugares ?? 0));
    if (comNumero.length > 0 && cabem.length === 0) {
      const fala = `Nenhum carro da lista cabe ${pergunta.lugares} pessoas ${cabeca.toLowerCase()}.${avisoAr}`;
      return { instrucao: `${fala} Não invente carro.`, fala, falaObrigatoria: true };
    }
    if (cabem.length > 0) base = cabem;
  }
  const porModelo = new Map<string, OfertaItem[]>();
  for (const item of base) {
    const grupo = porModelo.get(item.modelo) ?? [];
    grupo.push(item);
    porModelo.set(item.modelo, grupo);
  }
  const livres: OfertaItem[] = [];
  const ocupados: OfertaItem[] = [];
  for (const grupo of porModelo.values()) {
    const livre = grupo.find((item) => !carroOcupadoNoDia(item, inicio));
    if (livre) {
      livres.push(livre);
      continue;
    }
    const comVolta = grupo
      .filter((item) => item.volta_em != null && item.volta_em < "9999-01-01")
      .sort((a, b) => (a.volta_em ?? "").localeCompare(b.volta_em ?? ""));
    if (comVolta[0]) ocupados.push(comVolta[0]);
  }
  livres.sort((a, b) => (a.volta_em ?? "0000-01-01").localeCompare(b.volta_em ?? "0000-01-01"));
  if (preferido) {
    const escolhido = livres.findIndex((item) => item.modelo === preferido);
    if (escolhido > 0) {
      const [carro] = livres.splice(escolhido, 1);
      if (carro) livres.unshift(carro);
    }
  }
  ocupados.sort((a, b) => (a.volta_em ?? "").localeCompare(b.volta_em ?? ""));
  const livresTxt = livres.slice(0, 5).map((item) => {
    const preco = item.valor_diario != null ? ` (${reais(item.valor_diario)}/dia)` : "";
    const lugares = item.lugares != null ? `, ${item.lugares} lugares` : "";
    const ar = pergunta.querAr && temAr(item) ? ", ar-condicionado" : "";
    return `${item.modelo}${preco}${lugares}${ar}`;
  });
  const ocupaTxt = ocupados.slice(0, 3).map((item, i) =>
    i === 0
      ? `O primeiro a liberar é ${item.modelo}, em ${diaBr(item.volta_em!)}`
      : `${item.modelo} libera em ${diaBr(item.volta_em!)}`,
  );
  const fala =
    livresTxt.length === 0
      ? `${cabeca}, nenhum livre na lista.${avisoAr}${ocupaTxt.length > 0 ? ` ${ocupaTxt.join("; ")}.` : ""}`
      : `${cabeca}, livre na lista: ${livresTxt.join("; ")}.${avisoAr}${
          ocupaTxt.length > 0 ? ` ${ocupaTxt.join("; ")}.` : ""
        }`;
  return {
    instrucao: `${fala} Não invente modelo, preço, ar-condicionado nem data.`,
    fala,
    falaObrigatoria: true,
  };
}

/**
 * A IA lê a fala (segunda, uma noite, mais em conta). O carro, o status,
 * o contrato da placa e o “livre nesse dia” saem da gestão, não do modelo.
 */
export async function resolverPerguntaDeFrota(
  admin: SupabaseClient,
  orgId: string,
  texto: string,
  hoje: Date,
  deps: { fetchFn?: typeof fetch; exigirInterruptor?: boolean } = {},
): Promise<ResolucaoDaFrota> {
  let pergunta = lerPerguntaDeFrota(texto, hoje);
  if (!pergunta) return { instrucao: "", fala: null, jaConsultadas: [] };
  // "qual carro vcs tem" e "já viram o valor?": o que sobrou e não está na
  // frota não é modelo. A data e os lugares seguem. A IA responde o resto.
  // Um nome de verdade ("Fita ARGO", "a saveiro", "tem van") continua
  // "não temos" quando a lista não tem esse carro.
  const limpo = semInstrucaoDeMidia(texto);
  const sobra =
    pergunta.q != null &&
    (/\b(?:carro|carros|veiculo|veiculos)\b/.test(semAcento(limpo)) ||
      !pareceModeloPedido(limpo, pergunta.q));
  if (sobra && pergunta.q) {
    const checada = await conferirNaFrota(admin, orgId, pergunta.q, deps);
    if (checada.ok && checada.itens.length === 0) {
      pergunta = { ...pergunta, q: null, citaCarro: false };
    }
  }
  const partes: ParteDaPergunta[] = [];
  const jaConsultadas: string[] = [];
  let jaFalouPeriodo = false;
  if (!pergunta.q && pergunta.inicio && !pergunta.maisEmConta) {
    const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
    partes.push(lista.ok ? parteDoPeriodo(lista.itens, pergunta) : parteFrotaMuda("a lista"));
    if (lista.ok) jaConsultadas.push("moope_listar_oferta");
    jaFalouPeriodo = true;
  } else if (!pergunta.q && (pergunta.maisEmConta || pergunta.noites != null)) {
    partes.push(await parteCotacao(admin, orgId, pergunta, deps));
    jaConsultadas.push("moope_listar_oferta");
    if (pergunta.inicio && pergunta.fim) jaConsultadas.push("moope_consultar_disponibilidade");
  } else if (!pergunta.q && pergunta.querDisponibilidade && pedeCarroNaMensagem(texto)) {
    const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
    partes.push(lista.ok ? parteSemDatasComFrota(lista.itens) : parteFrotaMuda("a lista"));
    if (lista.ok) jaConsultadas.push("moope_listar_oferta");
  }
  const perguntaOCarro = Boolean(
    pergunta.q && (pergunta.querDisponibilidade || pergunta.citaCarro || pergunta.querPreco || pergunta.querVolta),
  );
  let frota: { ok: true; itens: OfertaItem[] } | { ok: false } | null = null;
  if (perguntaOCarro && pergunta.q) {
    frota = await conferirNaFrota(admin, orgId, pergunta.q, deps);
    if (frota.ok) jaConsultadas.push("moope_listar_oferta");
  }
  let semEsseCarro = false;
  if (pergunta.q && frota) {
    if (!frota.ok) {
      partes.push(parteFrotaMuda(pergunta.q));
      semEsseCarro = true;
    } else if (frota.itens.length === 0) {
      const opcoes = await opcoesDoCatalogo(admin, orgId, deps, pergunta.inicio, () => false, null);
      partes.push(parteNaoTem(pergunta.q, opcoes, pergunta.inicio));
      semEsseCarro = true;
    } else {
      if (pergunta.querDisponibilidade && pergunta.inicio && pergunta.fim) {
        let liberado: OfertaItem | null = null;
        let alugado: { modelo: string; volta: string | null; item: OfertaItem } | null = null;
        const travou = false;
        for (const item of frota.itens.slice(0, 4)) {
          const bloqueio = await bloqueioParaRetirada(admin, orgId, item, pergunta.inicio, deps);
          if (bloqueio.tipo === "sem_consulta") {
            if (item.status === "ALUGADO" || item.status === "RESERVADO") {
              alugado = { modelo: item.modelo, volta: item.volta_em, item };
              continue;
            }
            liberado = item;
            break;
          }
          if (bloqueio.tipo === "alugado") {
            alugado = { modelo: item.modelo, volta: bloqueio.volta, item };
            continue;
          }
          liberado = item;
          break;
        }
        if (!travou && !liberado && alugado) {
          const preso = alugado;
          const opcoes = await opcoesDoCatalogo(
            admin,
            orgId,
            deps,
            pergunta.inicio,
            (item) => item.modelo === preso.modelo,
            preso.item,
          );
          partes.push(parteAlugadoConfirmado(preso.modelo, preso.volta, opcoes, pergunta.inicio));
        } else if (!travou && liberado) {
          const carro = liberado;
          const nome = carro.modelo;
          if (carroOcupadoNoDia(carro, pergunta.inicio)) {
            const opcoes = await opcoesDoCatalogo(
              admin,
              orgId,
              deps,
              pergunta.inicio,
              (item) => item.modelo === carro.modelo,
              carro,
            );
            partes.push(parteAlugadoConfirmado(carro.modelo, carro.volta_em, opcoes, pergunta.inicio));
          } else {
            const disp = await consultarDisponibilidade(
              admin,
              orgId,
              { inicio: pergunta.inicio, fim: pergunta.fim, q: nome },
              deps,
            );
            if (!disp.ok || disp.situacao === "consulta_indisponivel") {
              const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
              partes.push(
                lista.ok
                  ? parteDoPeriodo(lista.itens, pergunta, nome)
                  : parteDisponibilidade({ ...pergunta, q: nome }, disp),
              );
              if (lista.ok) jaConsultadas.push("moope_listar_oferta");
            } else {
              const parte = parteDisponibilidade({ ...pergunta, q: nome }, disp);
              if (disp.situacao !== "disponivel") {
                const opcoes = await opcoesDoCatalogo(
                  admin,
                  orgId,
                  deps,
                  pergunta.inicio,
                  (item) => item.modelo === carro.modelo,
                  carro,
                );
                const quando =
                  pergunta.inicio && pergunta.fim ? periodo(pergunta.inicio, pergunta.fim) : "nesse período";
                const volta = disp.volta_em != null ? ` Volta em ${diaBr(disp.volta_em)}.` : "";
                const extra = textoDasOpcoes(opcoes, pergunta.inicio);
                parte.fala = `${nome} não está disponível ${quando}.${volta}${
                  extra || " Não tenho outro carro na frota nesse período."
                }`;
              }
              partes.push(parte);
              jaConsultadas.push("moope_consultar_disponibilidade");
            }
          }
        }
      } else if (pergunta.querDisponibilidade || pergunta.citaCarro) {
        const todosFora =
          frota.itens.length > 0 &&
          frota.itens.every((item) => item.status === "ALUGADO" || item.status === "RESERVADO");
        if (todosFora) {
          const primeiro = frota.itens[0]!;
          const opcoes = await opcoesDoCatalogo(
            admin,
            orgId,
            deps,
            null,
            (item) => frota.itens.some((meu) => meu.modelo === item.modelo),
            primeiro,
          );
          partes.push(parteAlugadoConfirmado(primeiro.modelo, primeiro.volta_em, opcoes, null));
        } else {
          partes.push(parteSemDatasComFrota(frota.itens));
        }
      }
      if (pergunta.querPreco) {
        const nome = qDaFrota(pergunta.q, frota.itens);
        if (pergunta.inicio && pergunta.fim && pergunta.q) {
          const cotacao = await consultarCotacao(
            admin,
            orgId,
            {
              q: pergunta.q,
              inicio: pergunta.inicio,
              fim: pergunta.fim,
              tipo_km: tipoKmDaMensagem(texto),
            },
            deps,
          );
          partes.push(partePrecoDaCotacao(nome, cotacao));
          jaConsultadas.push("moope_consultar_cotacao");
        } else {
          const dias =
            pergunta.inicio && pergunta.fim ? diasEntre(pergunta.inicio, pergunta.fim) : null;
          partes.push(partePreco(nome, semAcento(texto), { ok: true, itens: frota.itens }, dias));
        }
      }
      if (pergunta.querVolta && !pergunta.querDisponibilidade) {
        partes.push(parteVolta(pergunta.q, { ok: true, itens: frota.itens }));
      }
    }
  }
  if (!semEsseCarro && !jaFalouPeriodo && pergunta.lugares != null && pergunta.inicio) {
    const lista = await listarOferta(admin, orgId, deps, { visao: "todos" });
    partes.push(lista.ok ? parteDoPeriodo(lista.itens, pergunta) : parteFrotaMuda("a lista"));
    if (lista.ok) jaConsultadas.push("moope_listar_oferta");
  } else if (!semEsseCarro && !jaFalouPeriodo && pergunta.lugares != null) {
    const oferta = await listarOferta(admin, orgId, deps, {
      q: pergunta.q ?? undefined,
      lugares: pergunta.lugares,
    });
    partes.push(parteLugares(pergunta.lugares, oferta));
    if (oferta.ok && oferta.itens.length > 0) jaConsultadas.push("moope_listar_oferta");
  }
  if (!pergunta.q && pergunta.querVolta && !pergunta.querDisponibilidade) {
    const oferta = await listarOferta(admin, orgId, deps, { visao: "alugados_fim" });
    partes.push(parteVolta(pergunta.q, oferta));
    if (oferta.ok && oferta.itens.length > 0) jaConsultadas.push("moope_listar_oferta");
  }
  const fechado = fechar(partes);
  const consultadas = [...new Set(jaConsultadas)];
  const devolver = (fala: string | null): ResolucaoDaFrota => ({
    instrucao: fechado.instrucao,
    fala,
    jaConsultadas: consultadas,
  });
  if (fechado.fala === null) return devolver(null);
  if (deps.exigirInterruptor === false) return devolver(fechado.fala);
  const conn = await carregarConexaoLocadora(admin, orgId);
  if (conn?.kind === "juridico") return devolver(null);
  if (fechado.falaObrigatoria) return devolver(fechado.fala);
  if (!respostaDiretaDaConexao(conn)) return devolver(null);
  return devolver(fechado.fala);
}

function pedeContinuacao(texto: string, hoje: Date): boolean {
  const n = semAcento(texto);
  return (
    datasDaMensagem(texto, hoje).length > 0 ||
    duracaoDiasDaMensagem(texto) != null ||
    noitesDaMensagem(texto) != null ||
    /disponiv|livre|alugad|quanto|valor|preco|volta|liber|segunda|terca|quarta|quinta|sexta|sabado|domingo|noite|em conta|carro|lugares|pessoas/.test(
      n,
    ) ||
    /^(nao|errado|negativo|nada disso)( e hoje| era hoje| era isso)?$/.test(
      n.replace(/[^\p{L}\p{N}\s]/gu, "").trim(),
    )
  );
}

function dataFalada(isoData: string): string {
  const [ano, mes, dia] = isoData.split("-");
  return `${dia}/${mes}/${ano}`;
}

/**
 * A mensagem seguinte pode ser só a data. O carro foi dito no turno anterior.
 * "oi" não puxa o carro de volta.
 *
 * A data que a própria resposta já combinou (retirada 18/12, devolução 23/12)
 * entra de novo quando a pessoa continua sem repetir o dia. Sem isto a frase
 * pronta esquece o período e tira a conversa da IA.
 */
export function textoParaFrota(
  mensagens: readonly { direction: string; body: string }[],
  hoje: Date,
): string {
  const recentes: { direction: string; body: string }[] = [];
  for (let i = mensagens.length - 1; i >= 0 && recentes.length < 8; i -= 1) {
    const mensagem = mensagens[i];
    if (!mensagem?.body.trim()) continue;
    if (mensagem.direction !== "inbound" && mensagem.direction !== "outbound") continue;
    recentes.push({ direction: mensagem.direction, body: mensagem.body.trim() });
  }
  recentes.reverse();
  const entradas = recentes.filter((m) => m.direction === "inbound").slice(-3).map((m) => m.body);
  const ultima = entradas[entradas.length - 1] ?? "";
  if (!ultima) return "";
  const sozinha = lerPerguntaDeFrota(ultima, hoje);
  const segue = pedeContinuacao(ultima, hoje);
  let base = ultima;
  if (!sozinha?.q && entradas.length >= 2 && segue) {
    const junto = entradas.join("\n");
    const combinada = lerPerguntaDeFrota(junto, hoje);
    if (combinada?.q || combinada?.maisEmConta || combinada?.inicio || combinada?.lugares != null) {
      base = junto;
    }
  }
  if (sozinha?.q || !segue || datasDaMensagem(base, hoje).length > 0) return base;
  const saida = [...recentes]
    .reverse()
    .find((m) => m.direction === "outbound" && datasDaMensagem(m.body, hoje).length > 0);
  if (!saida) return base;
  const datas = [...datasDaMensagem(saida.body, hoje)].sort();
  const linha =
    datas.length >= 2
      ? `de ${dataFalada(datas[0]!)} a ${dataFalada(datas[datas.length - 1]!)}`
      : dataFalada(datas[0]!);
  return `${base}\n${linha}`;
}

export async function blocoDaPerguntaDeFrota(
  admin: SupabaseClient,
  orgId: string,
  texto: string,
  hoje: Date,
  deps: { fetchFn?: typeof fetch } = {},
): Promise<string> {
  const resolucao = await resolverPerguntaDeFrota(admin, orgId, texto, hoje, deps);
  return resolucao.instrucao;
}

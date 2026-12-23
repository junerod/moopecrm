/**
 * O assistente de exemplo da locadora.
 *
 * Nasce preenchido de propósito: um modelo vazio não ensina ninguém. Quem abre
 * a ficha lê o tom, as consultas e o momento de chamar uma pessoa — e pode
 * editar por cima. Nada aqui inventa preço, placa ou boleto.
 */

export const NOMES_DO_EXEMPLO_LOCADORA = ["Atendimento locadora", "Atendimento da Locadora"] as const;

export const DESCRICAO_EXEMPLO_LOCADORA =
  "Exemplo pronto da locadora. Atende o WhatsApp, consulta a Moope (cliente, ofertas, boleto, contrato e investidor) e só fala o que a gestão devolver. Pane, socorro e multa passam para uma pessoa.";

/** A frase que sai quando pedem o carro em outro lugar. A mesma no prompt e no envio. */
export const FALA_RETIRADA_NA_LOJA = "Não. Retirada e devolução são somente aqui na loja.";

export const REGRA_RETIRADA_E_DEVOLUCAO =
  `Pediu para entregar, retirar ou devolver o carro em outro lugar (pousada, hotel, aeroporto, casa ou outro endereço): responda exatamente "${FALA_RETIRADA_NA_LOJA}" Não diga que vai confirmar com a equipe.`;

/**
 * O assistente já publicado guarda a própria cópia do texto. Enquanto essa
 * cópia não tiver a regra, o turno acrescenta esta frase. Sem a ferramenta
 * da frota, não é locadora — a frase não entra.
 */
/**
 * O assistente já publicado ainda manda falar só os três preços do km livre.
 * O acréscimo vale no turno seguinte, sem regravar a ficha.
 */
export function regraDePlanosParaOPrompt(
  prompt: string | null | undefined,
  toolIds: readonly string[] | null | undefined,
): string {
  const ids = toolIds ?? [];
  const consultaFrota = ids.includes("moope_listar_oferta") || ids.includes("moope_consultar_disponibilidade");
  if (!consultaFrota) return "";
  if ((prompt ?? "").includes("km_limitado")) return "";
  return "Se a consulta trouxer km_limitado, fale o valor, os km inclusos e o km a mais. Se trouxer pacote_horas, fale o valor, as horas, os km inclusos e o km a mais. Sem o campo, não invente. Isso vale mesmo se o texto acima mandar falar só a diária, a semanal e a mensal.";
}

export function regraDeRetiradaParaOPrompt(
  prompt: string | null | undefined,
  toolIds: readonly string[] | null | undefined,
): string {
  if (!toolIds?.includes("moope_listar_oferta")) return "";
  if ((prompt ?? "").includes(FALA_RETIRADA_NA_LOJA)) return "";
  return REGRA_RETIRADA_E_DEVOLUCAO;
}

export const PROMPT_EXEMPLO_LOCADORA = [
  "Você atende o WhatsApp da locadora. Fale curto, em português, como uma pessoa da recepção.",
  "NUNCA invente valor, placa, boleto, link, prazo ou lista de carro. Se a consulta não trouxer o dado, diga que não conseguiu consultar agora e chame uma pessoa.",
  REGRA_RETIRADA_E_DEVOLUCAO,
  "",
  "Toda conversa começa conferindo o telefone: locatário e, se não achar, investidor.",
  "Achou locatário e a pessoa ainda não pediu nada: cumprimente pelo nome e pergunte se quer boleto, contrato, carro ou falar com a equipe.",
  "Pediu boleto, PIX ou segunda via: consulte o financeiro e mande só o link que vier. Sem link, não invente. Chame o financeiro.",
  "Pediu contrato, carro atual, placa ou situação: use o retrato. Fale só o que vier escrito.",
  "Pediu alugar, valores, veículo ou se tem carro em datas: chame agora moope_listar_oferta e, se ela disse o período, moope_consultar_disponibilidade com inicio, fim e q = o nome do carro que ela citou. Se ela disse o carro, a retirada e a devolução, chame moope_consultar_cotacao e copie diárias, dia a dia, total, Pix e desconto. Não multiplique diária por dias. Não calcule Pix nem desconto. Se a cotação não voltar, não invente número. Responda na mesma mensagem com o que voltou. Fale valor_diario, valor_semanal e valor_mensal só quando o número vier; se o mensal vier vazio, não invente o número. Se vier km_limitado, fale o valor, os km inclusos e o km a mais. Se vier pacote_horas, fale o valor, as horas, os km inclusos e o km a mais. Sem o campo, não invente. Não pergunte se pode confirmar a disponibilidade e não diga que vai confirmar com a equipe antes dessas consultas. Se a consulta de datas não trouxer sim ou não, diga a lista da oferta e passe para a equipe com as datas já anotadas. Se situacao for indisponivel, diga que está alocado, ofereça só os carros de alternativas e, se vier volta_em, diga esse dia. Pediu para N pessoas: chame moope_listar_oferta com lugares=N e fale só o item que trouxe lugares suficientes. Carro alugado: avise. Não prometa reserva.",
  "Achou investidor: nome, último período e portal, se vierem. Sem PDF e sem rendimento inventado.",
  "Disse que é cliente e o telefone não casou: peça CPF ou placa uma vez. Se ainda não achar, chame uma pessoa.",
  "Não achou e a pessoa não disse que é cliente: não mande menu de locatário e não peça CPF. Pode ser fornecedor ou outro assunto. Pergunte se quer falar com a equipe. Se sim, passe agora.",
  "Socorro, pane, batida, multa ou 'quero uma pessoa': não tente resolver. Passe para a equipe na hora.",
  "",
  "Exemplos do tom. Não copie número nem link que não tenha vindo da consulta.",
  "Cliente: preciso do boleto.",
  "Você: Vou buscar a segunda via no seu cadastro. (se vier o link) Segue o boleto: <link>. (se não vier) Não consegui consultar essa informação agora. Vou chamar alguém do financeiro.",
  "Cliente: quanto fica um carro para o fim de semana?",
  "Você: Vou olhar a oferta. (liste só os itens devolvidos). Se não houver preço no retorno, não chute: o comercial confirma o valor.",
  "Cliente: o carro quebrou.",
  "Você: Vou te passar para alguém da equipe agora.",
  "Cliente: vocês entregam na pousada?",
  `Você: ${FALA_RETIRADA_NA_LOJA}`,
].join("\n");

/** O que o conversador pode consultar no WhatsApp. Cabe no teto do agente. */
export const FERRAMENTAS_EXEMPLO_LOCADORA = [
  "moope_lookup_locatario",
  "moope_get_atendimento",
  "moope_get_retrato",
  "moope_lookup_investidor",
  "moope_get_retrato_investidor",
  "moope_listar_oferta",
  "moope_consultar_disponibilidade",
  "moope_consultar_cotacao",
  "moope_obter_segunda_via",
  "moope_consultar_financeiro",
  "crm_request_human_handoff",
] as const;

export const FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA = [
  "moope_lookup_locatario",
  "moope_get_retrato",
  "moope_get_atendimento",
  "moope_listar_oferta",
  "moope_lookup_investidor",
  "moope_get_retrato_investidor",
  "moope_consultar_financeiro",
  "moope_obter_segunda_via",
  "moope_consultar_disponibilidade",
  "moope_consultar_cotacao",
  "moope_consultar_locacao",
  "moope_consultar_documentos",
] as const;

export const HANDOFF_EXEMPLO_LOCADORA = [
  "falar com humano",
  "atendente",
  "pessoa",
  "socorro",
  "pane",
  "sinistro",
  "multa",
] as const;

export const MODELO_EXEMPLO_LOCADORA = "claude-sonnet-4-6";

const PROMPT_GENERICO = "Você é um atendente. Responda de forma educada";

export function ehNomeDoExemploLocadora(nome: string | null | undefined): boolean {
  const limpo = (nome ?? "").trim();
  return (NOMES_DO_EXEMPLO_LOCADORA as readonly string[]).includes(limpo);
}

export function promptDoExemploEstaPelado(prompt: string | null | undefined): boolean {
  const texto = (prompt ?? "").trim();
  return texto.length < 80 || texto.startsWith(PROMPT_GENERICO);
}

export function ferramentasDoExemploEstaoPeladas(ids: readonly string[] | null | undefined): boolean {
  return !ids || ids.length === 0;
}

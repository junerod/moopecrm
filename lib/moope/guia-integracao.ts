/**
 * O que a tela Integração MOOPE explica.
 *
 * Cada exemplo aponta para um controle que existe. Fonte do bot, ferramenta
 * do assistente e destino do menu saem dos módulos que o produto já usa —
 * a aba não inventa consulta.
 */
import {
  FERRAMENTAS_EXEMPLO_LOCADORA,
  FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA,
} from "@/lib/moope/exemplo-assistente-locadora";
import { FONTES_DE_CONSULTA, ROTULO_DA_FONTE, type FonteDeConsulta } from "@/lib/followup/graph-schema";
import { TOOLS_LOCADORA } from "@/lib/mcp/tools/catalogo/locadora";
import { ROTULO_MODO_MISTO } from "@/lib/moope/resposta-direta";

export const ABA_COMO_USAR = "como-usar";

/** O que a vitrine pode prometer. Cada item é um formato que o protocolo já tem. */
export interface FormatoComAMoope {
  id: string;
  titulo: string;
  gancho: string;
  como: string;
  limite: string;
}

export const VITRINE_MOOPE = {
  kicker: "CRM + Moope",
  titulo: "O WhatsApp fala o que a frota já sabe.",
  subtitulo:
    "A gestão continua dona do carro, do contrato e do boleto. O CRM atende. A frase que sai é só o que a Moope devolveu — no menu pronto ou na pergunta livre.",
} as const;

export const GANCHOS_DA_VITRINE = [
  {
    id: "menu",
    titulo: "Menu pronto",
    texto: "O bot manda o texto da gestão. O cliente escolhe. Este caminho não gasta chave de IA.",
  },
  {
    id: "livre",
    titulo: "Pergunta livre",
    texto:
      "O assistente entende do jeito da pessoa, consulta a Moope e fala só o que voltou. A chave de IA é a da locadora.",
  },
  {
    id: "chute",
    titulo: "Sem chute",
    texto: "Se a gestão não devolver o dado, a conversa passa para uma pessoa. Ninguém inventa preço, placa ou boleto.",
  },
] as const;

export const FORMATOS_COM_A_MOOPE: readonly FormatoComAMoope[] = [
  {
    id: "leitura",
    titulo: "Leitura na hora",
    gancho: "O cliente pergunta. O CRM consulta a gestão e responde na mesma conversa.",
    como: "GET na API da locadora: oferta, disponibilidade, financeiro, segunda via, contrato, documentos e investidor. Manutenção, multa, sinistro, vistoria e unidades ainda não têm lista.",
    limite: "Somente leitura. Não dá baixa, não emite cobrança, não fecha reserva e não cria locatário.",
  },
  {
    id: "eventos-entrada",
    titulo: "A gestão avisa o CRM",
    gancho: "Cadastro, contrato, processo e dívida entram no contato e no funil sem ninguém digitar de novo.",
    como: "POST de eventos: pessoa, contrato, processo e dívida. A chave vai no cabeçalho, nunca no endereço.",
    limite: "Atualiza ficha e card. Não abre o WhatsApp e não acorda a resposta automática.",
  },
  {
    id: "eventos-saida",
    titulo: "O CRM avisa a gestão",
    gancho: "A locadora fica sabendo quando a conversa nasce, o card muda de coluna ou o contato é atualizado.",
    como: "O CRM envia um evento assinado para o endereço que a gestão gravou no Ligar agora.",
    limite: "Avisa. Não altera contrato, boleto nem veículo do lado de lá.",
  },
  {
    id: "disparo",
    titulo: "A gestão pede o Zap",
    gancho: "Boleto e acesso nascem na locadora. O CRM entrega o texto no WhatsApp que o cliente já usa.",
    como: "POST de disparo, um destinatário por vez, com o link que a gestão já gerou.",
    limite: "Não acorda o assistente. No chip de QR, sem conversa anterior, não manda.",
  },
  {
    id: "canal",
    titulo: "O número aguenta?",
    gancho: "Antes de um lote de boletos, a gestão pergunta se o chip está aquecendo e quantos cabem hoje.",
    como: "GET do estado do canal: fase, teto do dia, janela de horário e se pode mandar agora.",
    limite: "Só responde o estado. Esta chamada não envia mensagem.",
  },
  {
    id: "abrir",
    titulo: "Abrir o CRM pela gestão",
    gancho: "O menu da Moope abre o atendimento aqui, na conversa ou no funil, sem embutir tela.",
    como: "POST de abertura. O e-mail precisa ser o mesmo dos dois lados e já ser desta empresa.",
    limite: "Não cria usuário. Quem não é membro não entra.",
  },
];

export const O_QUE_NAO_FAZ: readonly string[] = [
  "Não inventa preço, placa, data de volta nem quantos lugares cabem. Sem o campo, a frase não nasce.",
  "Não dá baixa, não emite boleto, não fecha reserva e não cria locatário a partir do chat.",
  "Não manda PDF nem rendimento que a gestão não devolveu.",
  "Evento de cadastro não inicia o WhatsApp sozinho. A conversa começa quando a pessoa escreve, ou quando a gestão dispara um texto.",
  "O disparo entrega o texto. Ele não liga a resposta automática.",
  "Manutenção, multa, sinistro, vistoria e unidades não têm lista só de leitura. O assistente não chama essas consultas. A conversa segue para uma pessoa.",
];

export interface PassoDaTela {
  menu: string;
  href: string;
  tituloDaJanela: string;
  oQueClicar: string;
}

export interface ExemploDePergunta {
  id: string;
  fonte: FonteDeConsulta | null;
  ferramenta: string | null;
  /** Outra chamada da mesma resposta, quando a primeira só identifica. */
  acompanha?: readonly string[];
  titulo: string;
  pergunta: string;
  resposta: string;
  tom: "emerald" | "sky" | "amber" | "violet" | "orange" | "teal";
  passo: PassoDaTela;
  limite: string;
}

const PASSO_BOT: PassoDaTela = {
  menu: "Automação & IA → Bots → quadro → Consultar gestão",
  href: "/app/ai/followups",
  tituloDaJanela: "Bots · bloco Consultar gestão",
  oQueClicar: "Marque uma fonte. Ligue o ramo «Não encontrou» a um bloco Humano.",
};

export const PASSO_ASSISTENTE: PassoDaTela = {
  menu: "Automação & IA → Assistentes IA → Conversa com o cliente → 4. O que faz",
  href: "/app/ai/agents",
  tituloDaJanela: "Assistente · O que faz",
  oQueClicar: "A ferramenta precisa estar ligada neste passo. Depois publique.",
};

export const PORTA_BOT = {
  id: "bot",
  titulo: "Pelo bot",
  href: "/app/ai/followups",
  menu: "Automação & IA → Bots",
  resumo:
    "O quadro manda um texto pronto. O cliente escolhe no menu, ou cai no bloco Consultar gestão. A frase que sai é só o que a gestão devolveu. Este caminho não gasta chave de IA.",
} as const;

export const PORTA_ASSISTENTE = {
  id: "assistente",
  titulo: "Pelo assistente de IA",
  href: "/app/ai/agents",
  menu: "Automação & IA → Assistentes IA",
  resumo:
    "O cliente pergunta do jeito dele. O assistente chama a gestão e fala só o que voltou. Na entrada ele lê o menu que a locadora editou. Para pensar, ele usa a chave que a sua empresa cola em Credenciais — não a chave da instalação.",
} as const;

export const PASSO_CREDENCIAL: PassoDaTela = {
  menu: "Automação & IA → Credenciais",
  href: "/app/ai/credentials",
  tituloDaJanela: "Credenciais · chave da inteligência",
  oQueClicar: "Cole a API key da sua empresa (Anthropic, OpenAI ou Google) e salve. Sem uma chave validada, o assistente da locadora fica em rascunho — ele não entra no ar com a chave da instalação.",
};

export const PASSO_HUMANO: PassoDaTela = {
  menu: "Automação & IA → Bots → bloco Humano",
  href: "/app/ai/followups",
  tituloDaJanela: "Bots · Quem recebe a conversa",
  oQueClicar: "Escolha a pessoa da equipe. Vazio manda para a Central, e a fila distribui.",
};

export const PASSO_FILA: PassoDaTela = {
  menu: "Organização → Distribuição de atendimento",
  href: "/app/settings/atendimento",
  tituloDaJanela: "Distribuição de atendimento",
  oQueClicar: "Abra Quem recebe a conversa. Manual: alguém puxa. Automática: quem está disponível, no horário e com vaga.",
};

export const PASSO_CONEXAO: PassoDaTela = {
  menu: "Integrações → Integração MOOPE → aba Conexão",
  href: "/app/integrations/moope",
  tituloDaJanela: "Integração MOOPE · Conexão",
  oQueClicar:
    "Não cole endereço nem chave. Na gestão, aba Atendimento, clique Ligar agora com o e-mail de quem já é desta empresa. A faixa verde daqui mostra o domínio de onde o atendimento lê.",
};

export interface CasoDeLigacao {
  id: "nasce-ligada" | "ja-existe";
  titulo: string;
  quando: string;
  ondeDigita: string;
  passos: readonly string[];
}

/**
 * Os dois nascimentos reais. Ligar agora é o único gesto.
 * Colar painel, chave ou caixa de entrada não liga a frota.
 */
export const CASOS_DE_LIGACAO: readonly CasoDeLigacao[] = [
  {
    id: "nasce-ligada",
    titulo: "A empresa nasce já ligada",
    quando:
      "A locadora ainda não tem empresa neste CRM, e o e-mail do Ligar agora não é membro de uma empresa que esteja solta.",
    ondeDigita:
      "Na gestão, em Empresa → Integração CRM → aba Atendimento. O e-mail e a senha são os deste CRM, não o login da locadora. Não se copia nada de lá para cá.",
    passos: [
      "Abra a gestão da locadora. Vá em Empresa → Integração CRM → aba Atendimento.",
      "Digite o e-mail de quem vai ser o dono aqui e a senha. Se esse e-mail ainda não entra neste CRM, essa senha vira a senha inicial. Se a pessoa já entra, a senha dela não muda.",
      "Clique em Ligar agora. Deixe os campos de endereço, chave e segredo em branco.",
      "A gestão grava a chave dos dois lados. Aqui nasce a empresa já com o endereço de leitura.",
      "Abra Integração MOOPE, aba Conexão. A faixa verde mostra o domínio da gestão, sem /dashboard e sem a página da caixa de entrada.",
      "O WhatsApp ainda pede o QR em Canais → Conexões. Sem o número, a lista de carros não sai no Zap.",
    ],
  },
  {
    id: "ja-existe",
    titulo: "A empresa já existe e ainda não está ligada",
    quando:
      "Alguém já criou a empresa aqui, por cadastro ou convite. A gestão ainda não gravou a chave. Colar o endereço do painel deixa a tela preenchida e a frota recusa a leitura.",
    ondeDigita:
      "O mesmo lugar: gestão → Empresa → Integração CRM → aba Atendimento. Digita-se só o e-mail e a senha de quem já é membro desta empresa. Nada se copia da gestão para esta tela.",
    passos: [
      "Neste CRM, olhe o canto superior direito. O e-mail da sessão e o nome da empresa embaixo são a empresa que vai receber a frota. Essa pessoa já precisa ser membro dela.",
      "Se estiver em outra empresa, saia e entre com o e-mail da locadora.",
      "Na gestão, aba Atendimento, digite esse mesmo e-mail e a senha deste CRM. Não é o login da locadora.",
      "Clique em Ligar agora. Não cole o painel, não cole chave, não cole a caixa de entrada.",
      "Volte na aba Conexão. A empresa continua a mesma. A faixa verde passa a mostrar o domínio da gestão. O texto do assistente que vocês já escreveram permanece.",
      "Se aparecer uma empresa nova com nome loc- e um número, o e-mail não era membro da empresa antiga. A antiga segue sem a chave. Entre com o e-mail certo e clique Ligar agora de novo.",
    ],
  },
];

export const O_QUE_NAO_COLAR: readonly string[] = [
  "Não copie chave, segredo ou endereço da gestão para colar nesta tela. O Ligar agora grava os dois lados.",
  "Não cole o endereço do painel (o que termina em /dashboard) nem a página da caixa de entrada deste CRM. Isso não é a API da frota.",
  "Não clique Ligar agora com um e-mail que não é membro da empresa que você quer ligar. Esse clique abre outra empresa.",
  "Se o mesmo e-mail for membro de duas empresas ainda soltas, o Ligar agora não escolhe entre elas: abre uma nova. Deixe uma só solta.",
];

/** O que o cliente pode ouvir hoje, no bot e no assistente de exemplo. */
export const EXEMPLOS_DE_PERGUNTA: readonly ExemploDePergunta[] = [
  {
    id: "oferta",
    fonte: "oferta",
    ferramenta: "moope_listar_oferta",
    acompanha: ["moope_consultar_disponibilidade", "moope_consultar_cotacao"],
    titulo: "Quais carros estão disponíveis",
    pergunta: "Quais carros vocês têm disponível?",
    resposta:
      "Veículos na gestão:\n• Onix — disponível — R$ 210,00/dia\n• Compass — alugado — R$ 3.200,00/mês",
    tom: "emerald",
    passo: PASSO_BOT,
    limite:
      "O bot lista a página de ofertas, até 8. No assistente, se a pessoa disse o carro e as datas, a consulta manda o nome em q e responde se aquele carro está livre ou alocado. Se vier indisponível, ofereça só os carros de alternativas e, se a gestão mandar volta_em, diga o dia em que o alugado volta. Pergunta de lugares (cabem 5 pessoas) lista só o carro cuja ficha trouxe lugares suficientes. Sem o número ou sem a data na ficha, ninguém inventa. Se não trouxer sim ou não, a conversa passa para a equipe com as datas já ditas, sem perguntar se pode confirmar. Sem preço no retorno, ninguém inventa valor.",
  },
  {
    id: "cliente",
    fonte: "cliente",
    ferramenta: "moope_lookup_locatario",
    titulo: "Este telefone já é cliente",
    pergunta: "Oi, já alugo com vocês.",
    resposta: "Encontrei o cadastro de Ana Lima.\nContrato: ativo.",
    tom: "sky",
    passo: PASSO_BOT,
    limite: "A busca é pelo telefone desta conversa. Nome sozinho não identifica. Se não achar, o quadro segue por «Não encontrou».",
  },
  {
    id: "situacao",
    fonte: "situacao",
    ferramenta: "moope_get_retrato",
    titulo: "Qual é o meu carro e o contrato",
    pergunta: "Qual carro está no meu nome?",
    resposta: "Ana Lima\nOnix · ABC1D23\nContrato mensal\nContrato: ativo.",
    tom: "violet",
    passo: PASSO_BOT,
    limite: "Placa, modelo, contrato e boleto só entram se o retrato da gestão trouxer. Sem o campo, a frase não nasce.",
  },
  {
    id: "financeiro",
    fonte: "financeiro",
    ferramenta: "moope_consultar_financeiro",
    titulo: "Parcelas e atraso",
    pergunta: "Estou devendo alguma parcela?",
    resposta: "Financeiro:\n• 2026-11-10 — R$ 1.890,00 — em aberto",
    tom: "amber",
    passo: PASSO_BOT,
    limite: "Lista parcelas que a gestão devolver. Não dá baixa e não cria cobrança.",
  },
  {
    id: "boleto",
    fonte: "boleto",
    ferramenta: "moope_obter_segunda_via",
    titulo: "Segunda via do boleto ou PIX",
    pergunta: "Me manda o boleto.",
    resposta: "Segunda via do boleto: https://cobranca.exemplo/boleto/abc",
    tom: "orange",
    passo: PASSO_BOT,
    limite: "Só link https que a gestão já gerou. Sem link, o bloco vai para «Não encontrou» e uma pessoa assume.",
  },
  {
    id: "disponibilidade",
    fonte: "disponibilidade",
    ferramenta: "moope_consultar_disponibilidade",
    titulo: "Este carro nestas datas",
    pergunta: "A Saveiro está livre amanhã?",
    resposta: "Saveiro está disponível no dia 24/11/2026. Diária R$ 210,00.",
    tom: "violet",
    passo: PASSO_BOT,
    limite:
      `O bloco lê a última mensagem. Entende 28/11, hoje, amanhã, depois de amanhã e semana que vem (a segunda a domingo seguintes; se hoje já é segunda, é a outra semana). A data escrita ganha da palavra. Sem o nome do carro ou sem sim ou não, o fluxo segue por «Não encontrou». Este bloco manda a frase mesmo com o interruptor da conversa livre desligado: quem colocou o bloco já escolheu. Na conversa livre, ter o carro, estar alugado e ficar livre num período também saem na frase da gestão, com ou sem «${ROTULO_MODO_MISTO}». Preço sem número continua na IA, com o fato já consultado.`,
  },
  {
    id: "documentos",
    fonte: "documentos",
    ferramenta: "moope_consultar_documentos",
    titulo: "Documentos do cadastro",
    pergunta: "Quais documentos vocês têm no meu nome?",
    resposta: "No cadastro constam: CNH, comprovante de residência.",
    tom: "orange",
    passo: PASSO_BOT,
    limite:
      "Só o nome que a gestão devolveu, até seis. Não manda arquivo e não inventa tipo. Sem telefone nesta conversa, ou sem nome na lista, o bloco segue por «Não encontrou».",
  },
  {
    id: "investidor",
    fonte: "investidor",
    ferramenta: "moope_lookup_investidor",
    acompanha: ["moope_get_retrato_investidor"],
    titulo: "Este telefone é investidor",
    pergunta: "Quero ver meu portal.",
    resposta: "Encontrei o investidor Carlos Nunes.\nÚltimo período: 2026-10.\nPortal: https://portal.exemplo/i/9",
    tom: "teal",
    passo: PASSO_BOT,
    limite: "Nome, último período e o link do portal. Não envia PDF nem rendimento que a gestão não mandou.",
  },
];

export const EXEMPLO_DE_PESSOA = {
  titulo: "Passar para uma pessoa",
  pergunta: "Quero falar com alguém.",
  resposta: "Vou te passar para uma pessoa da equipe.",
  limite:
    "No bot, o bloco Humano entrega a conversa para o membro que você escolheu. No assistente, o pedido cai no rodízio de quem está disponível; se ninguém estiver, fica na fila. O cliente continua neste WhatsApp. Ninguém disca para o celular do atendente.",
} as const;

/** Consultas que o exemplo liga no painel do atendente, e o cliente não ouve sozinho. */
export function ferramentasSoDoAtendente(): readonly string[] {
  const doCliente = new Set<string>(FERRAMENTAS_EXEMPLO_LOCADORA);
  return FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA.filter((id) => !doCliente.has(id));
}

export function rotuloDaFerramenta(nome: string): string {
  return TOOLS_LOCADORA.find((t) => t.name === nome)?.rotulo ?? nome;
}

export function explicacaoDaFerramenta(nome: string): string {
  return TOOLS_LOCADORA.find((t) => t.name === nome)?.explicacao ?? "";
}

/** Catálogo que existe e não está nem na fala com o cliente nem no operador do exemplo. */
export function ferramentasForaDoExemplo(): readonly string[] {
  const ligadas = new Set<string>([
    ...FERRAMENTAS_EXEMPLO_LOCADORA,
    ...FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA,
  ]);
  return TOOLS_LOCADORA.map((t) => t.name).filter((nome) => !ligadas.has(nome));
}

export function exemplosCobremTodasAsFontes(): boolean {
  const fontes = new Set(EXEMPLOS_DE_PERGUNTA.map((e) => e.fonte));
  return FONTES_DE_CONSULTA.every((fonte) => fontes.has(fonte));
}

export function rotuloVisivel(fonte: FonteDeConsulta): string {
  return ROTULO_DA_FONTE[fonte];
}

export interface ChamadaDaGestao {
  id: string;
  nome: string;
  quando: string;
  caminho: string;
  campos: string;
  frase: string;
  seFaltar: string;
}

/**
 * O que a página Integração MOOPE explica, chamada por chamada.
 * O caminho é o GET que o CRM faz na gestão. A frase é o que o cliente pode ouvir.
 */
export const CHAMADAS_DA_GESTAO: readonly ChamadaDaGestao[] = [
  {
    id: "oferta",
    nome: "Veículos e valores",
    quando: "Bloco «Veículos e valores» no bot, ou a pergunta livre «quais carros vocês têm». Não precisa do interruptor.",
    caminho: "GET /api/crm/oferta",
    campos: "modelo, situacao, valor_diario, valor_semanal, valor_mensal, lugares e volta_em, cada um só se a gestão mandou.",
    frase: "Uma linha por carro, até 8. Exemplo: Onix — disponível — R$ 210,00/dia.",
    seFaltar: "Sem valor, a linha não traz preço. Lista vazia não vira mensagem: o bot segue por «Não encontrou».",
  },
  {
    id: "disponibilidade",
    nome: "Carro nestas datas",
    quando:
      `Bloco «Carro nestas datas» lê a última mensagem e manda a frase mesmo com o interruptor desligado. Na conversa livre, ter o carro, estar alugado e ficar livre num período também saem nessa frase, com ou sem «${ROTULO_MODO_MISTO}». Sem o modelo na lista, a frase diz que não temos — não pede data e não troca o nome. «2 dias» é duração, não é calendário: sem dia de início e fim, a frase não diz que está livre.`,
    caminho: "GET /api/crm/disponibilidade — q, inicio e fim. A data pode ser 28/11, hoje, amanhã, depois de amanhã ou semana que vem. A data escrita ganha da palavra.",
    campos: "situacao (disponivel ou indisponivel), valor_diario, valor_semanal, valor_mensal, preco sem nome de período, alternativas e volta_em.",
    frase: "Saveiro está disponível de 28/11/2026 a 30/11/2026. Diária R$ 210,00. Semanal e mensal entram na mesma frase só quando o número veio.",
    seFaltar: "Sem o nome do carro, a frase não nasce. Sem sim ou não, o bot segue por «Não encontrou» e a conversa livre passa para a equipe com as datas já ditas. Vários carros com tarifas diferentes não viram um preço só. volta_em só entra se todo carro perguntado tiver data de fim.",
  },
  {
    id: "cotacao",
    nome: "Cotação do período",
    quando: "A pessoa disse o carro, a retirada e a devolução. O assistente pede o pacote fechado e só copia.",
    caminho: "GET /api/crm/cotacao — q, inicio, fim e, se ela disse, tipo_km.",
    campos: "diarias, dias (valor e vigência da tabela), total, valor_pix, valor_com_desconto e planos. Sem o campo, ninguém inventa.",
    frase: "Polo, 7 diárias, total R$ 1.400,00, Pix R$ 1.330,00, desconto R$ 1.260,00.",
    seFaltar: "Sem o pacote, a Cloe não multiplica diária e não calcula Pix nem desconto. Diz que não conseguiu consultar agora.",
  },
  {
    id: "cliente",
    nome: "Quem é o cliente",
    quando: "Bloco «Quem é o cliente», ou a conversa livre quando a ferramenta de cadastro está ligada no assistente.",
    caminho: "GET /api/crm/locatario — busca pelo telefone desta conversa.",
    campos: "nome e contrato_status.",
    frase: "Encontrei o cadastro de Ana Lima. Contrato: ativo.",
    seFaltar: "Nome sozinho não identifica. Sem telefone ou sem cadastro, «Não encontrou».",
  },
  {
    id: "situacao",
    nome: "Contrato do cliente",
    quando: "Bloco «Contrato do cliente». Na conversa livre, «qual carro está no meu nome» usa o retrato.",
    caminho: "GET /api/crm/locatario/:id/retrato, depois de achar o telefone.",
    campos: "nome, modelo, placa, contrato e boleto_url ou invoice_url, se já existirem.",
    frase: "Ana Lima. Onix · ABC1D23. Contrato: ativo.",
    seFaltar: "Campo ausente não entra na frase. Sem o retrato, «Não encontrou».",
  },
  {
    id: "financeiro",
    nome: "Parcelas e atraso",
    quando: "Bloco «Parcelas e atraso». Na conversa livre, «quanto estou devendo» só vira frase sozinha com o interruptor marcado e a ferramenta de financeiro ligada.",
    caminho: "GET /api/crm/locatario/:id/financeiro",
    campos: "parcelas com vencimento, valor e status. amount_cents e days_late só quando são maiores que zero.",
    frase: "Financeiro: 2026-11-10 — R$ 1.890,00 — em aberto. Em aberto: R$ 180,00. Atraso de 4 dias.",
    seFaltar: "Sem parcela, a frase não nasce. O CRM não dá baixa e não cria cobrança.",
  },
  {
    id: "boleto",
    nome: "Segunda via",
    quando: "Bloco «Segunda via do boleto». Na conversa livre, «me manda o boleto» ou «o PIX» só sai sozinho com o interruptor marcado.",
    caminho: "GET /api/crm/locatario/:id/segunda-via. Se falhar, o boleto pode usar o link que o retrato já tinha. O PIX não.",
    campos: "boleto_url, pix_url e portal_url. Só entra endereço https.",
    frase: "Segunda via do boleto: {https}. PIX: {https}. Se pediu boleto e só existe o portal: O boleto abre no portal: {https}.",
    seFaltar: "PIX sem URL não vira o link do boleto. http é tratado como ausente. Sem nenhum link, «Não encontrou» e uma pessoa assume.",
  },
  {
    id: "locacao",
    nome: "Locação em andamento",
    quando: "Conversa livre, com a ferramenta de locação ligada e o interruptor marcado. Ainda não há bloco próprio no bot: o bloco «Contrato do cliente» mostra o retrato.",
    caminho: "GET /api/crm/locatario/:id/locacoes",
    campos: "modelo, placa, status, data_inicio e data_fim. Não há valor da locação nesta lista.",
    frase: "Sua locação: Saveiro, placa ABC1D23, ativo, desde 01/11/2026.",
    seFaltar: "Lista vazia usa o modelo, a placa e o status do retrato, sem inventar data. Status com número ou sublinhado não é falado.",
  },
  {
    id: "documentos",
    nome: "Documentos do cadastro",
    quando: "Bloco «Documentos do cadastro», ou a conversa livre com a ferramenta de documentos e o interruptor marcado.",
    caminho: "GET /api/crm/locatario/:id/documentos",
    campos: "o nome do documento (tipo ou título). Não baixa o arquivo.",
    frase: "No cadastro constam: CNH, comprovante de residência.",
    seFaltar: "Sem nome, ou nome genérico «documentos», a frase não nasce. Sem telefone, «Não encontrou».",
  },
  {
    id: "investidor",
    nome: "Quem é o investidor",
    quando: "Bloco «Quem é o investidor». A busca é pelo telefone, não pelo nome.",
    caminho: "GET /api/crm/investidor e, se achar, GET /api/crm/investidor/:id/retrato",
    campos: "nome, ultimo_periodo e portal_url https.",
    frase: "Encontrei o investidor Carlos Nunes. Último período: 2026-10. Portal: {https}.",
    seFaltar: "Sem nome, «Não encontrou». Sem período ou sem portal, a frase fica só com o nome. Não envia PDF nem rendimento.",
  },
];

export const CONSULTAS_QUE_A_GESTAO_NAO_LISTA: readonly { nome: string; caminho: string }[] = [
  { nome: "Manutenção", caminho: "GET /api/crm/locatario/:id/manutencao" },
  { nome: "Multas", caminho: "GET /api/crm/locatario/:id/multas" },
  { nome: "Sinistros", caminho: "GET /api/crm/locatario/:id/sinistros" },
  { nome: "Vistoria", caminho: "GET /api/crm/locatario/:id/vistoria" },
  { nome: "Unidades", caminho: "GET /api/crm/unidades" },
];

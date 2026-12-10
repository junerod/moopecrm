/**
 * Manual público da ligação escritório → CRM.
 * Cada frase daqui corresponde a um campo que o código já envia ou já lê.
 * Não promete dado que o escritório não manda, nem fato que a inteligência não recebe.
 */

export const CAMINHO_DO_ESCRITORIO = "/ajuda/facejus";
/** O endereço antigo. Continua abrindo, e cai no caminho novo. */
export const CAMINHO_ANTIGO_DO_ESCRITORIO = "/ajuda/escritorio";
export const ROTULO_DO_ESCRITORIO = "O que o escritório manda para o atendimento";

export const CHAVES = [
  {
    nome: "Chave de entrada",
    prefixo: "mop_",
    uso: "Nasce quando o escritório liga pelo botão. Avisa cliente e processo, e abre o CRM pelo menu.",
  },
  {
    nome: "Token de leitura",
    prefixo: "dsk_",
    uso: "Nasce no mesmo botão, com permissão de ler e de mexer no funil. O escritório lê agenda, funil, indicadores e o quadro.",
  },
  {
    nome: "Segredo de saída",
    prefixo: "assinatura",
    uso: "Nasce no mesmo botão. Confere o aviso que o CRM manda de volta: conversa aberta, coluna mudou, telefone descoberto.",
  },
] as const;

export const PESSOA = [
  "Nome",
  "Telefone, só quando vira número do Brasil com DDI",
  "E-mail, se estiver preenchido",
  "O código do cliente no escritório",
] as const;

export const PROCESSO = [
  "O código do cliente dono do processo",
  "O título: número do processo, ou a pasta, ou a palavra Processo com o código",
  "A coluna do funil Processos",
  "O valor da causa, em centavos, só quando é maior que zero",
] as const;

export const ETAPAS = [
  ["Arquivado no escritório", "Arquivado"],
  ["O nome da fase já é uma coluna", "Essa coluna"],
  ["Aguardando documentos", "Documentos"],
  ["Em análise, ou gerando análise", "Em andamento"],
  ["Ementa ou voto gerado", "Aguardando decisão"],
  ["Suspenso", "Aguardando decisão"],
  ["Finalizado ou encerrado", "Encerrado"],
  ["Nenhum desses", "Novo processo"],
] as const;

export const COLUNAS = [
  "Novo processo",
  "Documentos",
  "Em andamento",
  "Audiência marcada",
  "Aguardando decisão",
  "Encerrado",
  "Arquivado",
] as const;

export const NAO_VIAJA = [
  "Contrato e dívida não saem do escritório. Esses avisos são da locadora.",
  "O cadastro não abre conversa de WhatsApp e não acorda a inteligência do CRM.",
  "O cliente pode ser atualizado de novo. O processo só cria o card na primeira vez: o mesmo código depois é ignorado.",
  "O código da pessoa e o código do processo usam a mesma porta. Se os dois forem o mesmo número, o segundo aviso não entra.",
  "Pessoa sem nome não é enviada. Processo sem cliente não é enviado.",
] as const;

export const VOLTA = [
  {
    aviso: "Conversa aberta",
    efeito: "O escritório marca que aquele cliente já tem fio no CRM. Só se o código for o do cliente e a ficha existir.",
  },
  {
    aviso: "Coluna mudou",
    efeito: "O escritório registra o aviso. O processo continua dono do escritório.",
  },
  {
    aviso: "Contato atualizado",
    efeito: "Se o CRM descobriu um telefone e a ficha do escritório estava sem telefone, ele preenche. Não troca um telefone que já existe.",
  },
  {
    aviso: "Consulta marcada",
    efeito: "A secretaria marcou uma consulta presencial. O aviso traz cidade, resumo e telefone.",
  },
] as const;

export const LEITURA = [
  {
    titulo: "Agenda",
    itens: [
      "Título",
      "Tipo",
      "Começo e fim",
      "Situação",
      "Nome do contato e o código dele no escritório",
      "No escritório: telefone, resumo, e se foi a secretaria ou a equipe",
    ],
  },
  {
    titulo: "Obrigações de hoje e atrasadas",
    itens: ["Texto", "Prazo", "Situação", "Temperatura", "Título do negócio", "Nome e código do contato"],
  },
  {
    titulo: "Negócios do cliente",
    itens: ["Título", "Situação", "Funil e coluna", "Valor", "Temperatura", "Data", "Nome e código do contato"],
  },
  {
    titulo: "Funil",
    itens: ["Nome do funil", "Abertos, ganhos e perdidos", "Valor em aberto", "Nome, quantidade e valor de cada coluna"],
  },
  {
    titulo: "Indicadores",
    itens: [
      "Fila e espera",
      "Conversas abertas",
      "Leads novos e oportunidades",
      "Ganhos, perdidos e conversão",
      "Sem próximo passo e atrasados",
      "Campanha do período: enviados, respostas, saídas, ganhos e perdidos",
      "Motivos de perda",
    ],
  },
  {
    titulo: "Quadro",
    itens: [
      "Colunas, cor e se a coluna é ganho ou perda",
      "Card: título, valor, moeda, temperatura, etiquetas, tempo na coluna",
      "Nome do contato, papel e código no escritório",
      "Próximo passo: texto, prazo e se está em dia",
      "Histórico: tipo, rótulo, motivo e hora. Sem nome de usuário.",
    ],
  },
] as const;

export const ESCRITA = [
  "Mover o card de coluna",
  "Marcar ganho",
  "Marcar perda, com o motivo escrito",
  "Gravar o próximo passo e, se quiser, a data",
  "Editar título, valor ou temperatura",
] as const;

export const IA_RECEBE = [
  "Nome, telefone e e-mail do lead. O que faltar vai como não informado.",
  "As últimas 12 mensagens da conversa.",
  "A triagem anterior: assunto, categoria, urgência, resumo e a última resposta.",
  "A etapa do atendimento no escritório, ou a frase não consta.",
  "Até 8 documentos que estão pendentes ou solicitados. O nome de cada um.",
  "A próxima reunião futura: dia e hora, tipo e local, se existirem.",
] as const;

export const IA_SEM_MODELO = [
  {
    pergunta: "Em que etapa está meu atendimento?",
    resposta: "A frase sai com o nome da etapa. Sem chamar o modelo.",
  },
  {
    pergunta: "Quais documentos ainda faltam?",
    resposta: "A frase lista os nomes pendentes, no máximo seis. Sem chamar o modelo.",
  },
  {
    pergunta: "Quando é a minha reunião?",
    resposta: "A frase diz dia, hora e local. Sem chamar o modelo.",
  },
] as const;

export const IA_COM_MODELO = [
  "A pergunta mistura mais de um assunto.",
  "A mensagem passa de 180 caracteres.",
  "Aparece palavra de assunto jurídico: parecer, processo, juiz, sentença, recurso, indenização, prazo, causa, ganhar ou advogado.",
  "O cadastro não tem o fato pedido. Aí a inteligência escreve, com a ordem de não inventar.",
] as const;

export const IA_NAO_RECEBE = [
  "Número do processo, vara, juiz e peças.",
  "Valor da causa. Esse número vai para o card do CRM, não para o prompt.",
  "Agenda do escritório inteiro, funil, indicadores e cards de outras pessoas.",
  "O quadro que a tela do escritório leu. Essa leitura é da tela, não da inteligência.",
  "A inteligência do CRM. O aviso de cliente ou processo não a acorda.",
] as const;

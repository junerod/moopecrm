/**
 * Tutorial público do modo misto. Sem nome de cliente: a página é de produto.
 * Os dólares são de um exemplo medido de 14 dias de uma locadora, em dezembro
 * de 2026. Não são meta e não valem para toda empresa.
 */
export const CAMINHO_DO_TUTORIAL = "/ajuda/modo-misto";
export const PDF_DO_TUTORIAL = "/ajuda/modo-misto.pdf";

export const ROTULO_DA_PAGINA = "Como o WhatsApp responde";

export const EXEMPLO_DE_GASTO = {
  dias: 14,
  cotacaoReais: 5.69,
  cotacaoQuando: "9 de dezembro de 2026",
  linhas: [
    { nome: "Antes, tudo na inteligência", dolar: 179, reais: 1019 },
    { nome: "Com o que já está no ar", dolar: 123, reais: 700 },
    { nome: "Modo misto, piso medido", dolar: 121, reais: 688 },
    { nome: "Se a frota fechar na gestão", dolar: 102, reais: 580 },
    { nome: "Teto, com boleto e contrato", dolar: 89, reais: 506 },
  ],
  trintaDias: [384, 265, 258, 218, 190],
} as const;

export const PASSOS = [
  {
    n: "1",
    titulo: "Abra Integrações",
    texto: "No menu, entre em Integrações e escolha a conexão da gestão da frota.",
  },
  {
    n: "2",
    titulo: "Marque o modo misto",
    texto: "O nome na tela é «Modo misto: a gestão responde o que fechou». A inteligência continua ligada.",
  },
  {
    n: "3",
    titulo: "Deixe as ferramentas no assistente",
    texto: "Carro, boleto, contrato e documentos só fecham sozinhos se o assistente publicado tiver essa consulta.",
  },
  {
    n: "4",
    titulo: "Fale como o cliente fala",
    texto: "Mande uma pergunta de carro com o dia, ou peça o boleto de um telefone que já está no cadastro. O resto da conversa segue na inteligência.",
  },
] as const;

export const CAMINHOS = [
  {
    titulo: "A gestão já sabe",
    cor: "emerald",
    exemplo: "A Saveiro está livre de 10/12 a 15/12?",
    resposta: "Saveiro está disponível de 10/12/2026 a 15/12/2026. Diária R$ 210,00.",
    nota: "A frase sai na hora. Essa mensagem não paga o modelo.",
  },
  {
    titulo: "Faltou um pedaço",
    cor: "amber",
    exemplo: "Me manda o PIX.",
    resposta: "A inteligência escreve, dizendo que o PIX não tem link. Ela não inventa endereço.",
    nota: "A consulta já foi feita. A inteligência não busca de novo.",
  },
  {
    titulo: "Conversa aberta",
    cor: "sky",
    exemplo: "Oi, ainda tem carro para o fim de semana da família?",
    resposta: "A inteligência responde, com educação, e pode perguntar o dia e o modelo.",
    nota: "Oi, sim, endereço, retirada e socorro continuam com a inteligência.",
  },
] as const;

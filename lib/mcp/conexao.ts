/**
 * O que a tela de tokens mostra para alguém ligar o ChatGPT ou o Cursor.
 *
 * Sem isto a chave existe e o endereço não: a pessoa cria o token, não sabe
 * onde colar, e a coluna "Último uso" fica em "Nunca" para sempre.
 *
 * Client-safe: não lê env, não monta segredo.
 */

export const CAMINHO_MCP = "/api/mcp";

/** Escopos de uma chave que só lê. Escrever no funil é outra chave, de propósito. */
export const ESCOPOS_DE_LEITURA = ["mcp:read", "role:manager"] as const;

/** Nome que a porta MCP grava. A pessoa reconhece a linha na tabela de tokens. */
export const NOME_DA_CHAVE_DE_LEITURA = "Leitura da operação";

/**
 * Entra no bloco do Cursor enquanto a chave ainda não foi criada nesta visita.
 * O recado para o cliente nunca leva este marcador nem a chave.
 */
export const MARCADOR_DA_CHAVE = "COLE_A_CHAVE_AQUI";

export function urlDoMcp(origem: string): string {
  const base = origem.trim().replace(/\/+$/, "");
  return `${base}${CAMINHO_MCP}`;
}

/** JSON que o Cursor cola em MCP. `chave` é o plaintext, ou o marcador antes de criar. */
export function blocoDoCursor(url: string, chave: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        crm: {
          url,
          headers: {
            Authorization: `Bearer ${chave}`,
          },
        },
      },
    },
    null,
    2,
  );
}

/**
 * Texto para WhatsApp ou e-mail. Leva o endereço desta instalação e o caminho
 * na tela. A chave fica de fora: ela aparece uma vez, na hora de criar.
 */
export function textoDoRecado(url: string): string {
  return [
    "Para o ChatGPT ou o Claude lerem a operação desta empresa:",
    "",
    `1. Endereço: ${url}`,
    "2. Quem administra abre Configurações, porta MCP, e cria a chave de leitura. Ela aparece uma vez.",
    "3. No Claude ou no Cursor, cole o bloco que a tela copia. No ChatGPT, autenticação OAuth: registro dinâmico, ou ID do cliente crm, segredo vazio e método none. O login é o desta instalação.",
    "",
    "A chave só lê: conversas, funil, agenda e equipe. Não conecta o WhatsApp.",
    "Perguntar aqui dentro, sem chave, é a tela Análise.",
  ].join("\n");
}

export type PassoDeLigacao = { titulo: string; partes: string[] };

/**
 * O ChatGPT não cola a chave. Ele abre o login desta instalação, como o
 * Facejus e o MOOPE. O ID fixo existe para o formulário manual; o registro
 * dinâmico dispensa esse campo.
 */
export function passosDoChatGpt(): PassoDeLigacao[] {
  return [
    {
      titulo: "Abra Plugins no computador",
      partes: [
        "Em chatgpt.com, abra Plugins e escolha Adicionar servidor MCP personalizado. No celular esse botão muitas vezes não aparece.",
      ],
    },
    {
      titulo: "Cole o endereço",
      partes: [
        "No nome, use o nome desta empresa. Em Conexão, URL do servidor, cole o endereço desta tela, inteiro, terminando em /api/mcp.",
      ],
    },
    {
      titulo: "Autenticação OAuth",
      partes: [
        "Em Autenticação, escolha OAuth. Em Método de registro, escolha o registro dinâmico e deixe o ID do cliente vazio: o ChatGPT busca sozinho.",
        "Se o formulário só aceitar cliente definido por você, o ID do cliente é crm. O segredo fica vazio. O método de autenticação no endpoint de token é none.",
      ],
    },
    {
      titulo: "Entre com a sua conta",
      partes: [
        "Marque que entendeu e crie o plugin. O ChatGPT abre o login desta instalação, com a logo daqui. Use o mesmo e-mail e a mesma senha, e confirme Permitir leitura. A conta precisa ser de gerente ou administrador.",
      ],
    },
  ];
}

/** O Claude e o Cursor usam o mesmo bloco, com o endereço e o cabeçalho. */
export function passosDoClaude(): PassoDeLigacao[] {
  return [
    {
      titulo: "Abra o Claude na conta certa",
      partes: [
        "No computador, entre na conta do Claude que vai perguntar desta empresa. A senha do Claude fica no Claude. A chave desta tela é outra coisa.",
      ],
    },
    {
      titulo: "Cole o bloco",
      partes: [
        "No aplicativo ou no Claude do computador, cole o bloco desta tela na configuração de MCP.",
        "No site claude.ai: Personalizar, Conectores, adicionar conector personalizado. Cole o endereço. Onde pedir cabeçalho, use Authorization com Bearer e a chave. Não preencha Client ID nem Client Secret.",
      ],
    },
    {
      titulo: "Ligue num chat novo",
      partes: [
        "Abra um chat novo, ligue o conector e pergunte. Sem o conector ligado, o Claude conversa sozinho e os números não vêm daqui.",
      ],
    },
  ];
}

export const PERGUNTAS_DO_MCP = [
  "Quantas conversas estão na fila?",
  "Quais negócios estão sem próximo passo?",
  "O que a agenda tem esta semana?",
  "Quem da equipe está nesta empresa?",
] as const;

export function linhaDoCabecalho(chave: string): string {
  return `Authorization: Bearer ${chave}`;
}

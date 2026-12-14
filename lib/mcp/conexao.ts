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
    "3. No Claude ou no Cursor, cole o bloco que a tela copia. No ChatGPT, cole o endereço e o cabeçalho Authorization com a chave.",
    "",
    "A chave só lê: conversas, funil, agenda e equipe. Não conecta o WhatsApp.",
    "Perguntar aqui dentro, sem chave, é a tela Análise.",
  ].join("\n");
}

export type PassoDeLigacao = { titulo: string; partes: string[] };

/** O ChatGPT cola o endereço e o cabeçalho. Esta instalação não entra por OAuth. */
export function passosDoChatGpt(): PassoDeLigacao[] {
  return [
    {
      titulo: "Entre no ChatGPT pelo computador",
      partes: [
        "Abra chatgpt.com na conta que vai perguntar desta empresa. No celular o botão de criar o conector muitas vezes não aparece.",
      ],
    },
    {
      titulo: "Crie um conector personalizado",
      partes: [
        "Em Configurações, abra Conectores ou Apps e crie um conector personalizado. Em inglês o botão se chama Add custom MCP server.",
      ],
    },
    {
      titulo: "Cole o endereço e a chave",
      partes: [
        "No nome, use o nome desta empresa. No endereço, cole o quadro desta tela, inteiro, terminando em /api/mcp.",
        "Onde houver campo de cabeçalho, use Authorization e o valor Bearer seguido da chave. Se a tela só oferecer entrar com uma conta e não tiver esse campo, use o Claude ou o Cursor: esta instalação autentica pela chave, não por OAuth.",
      ],
    },
    {
      titulo: "Pergunte num chat novo",
      partes: [
        "Abra um chat novo e pergunte da operação. Um chat antigo, em branco, responde sem olhar esta empresa.",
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

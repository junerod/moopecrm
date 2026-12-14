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

/** Nome que a tela Conectar grava. A pessoa reconhece a linha na tabela de tokens. */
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
    "Para o Cursor ler a operação desta empresa:",
    "",
    `1. Endereço: ${url}`,
    "2. Quem administra abre Conectar, no menu Análise, e cria a chave de leitura. Ela aparece uma vez.",
    "3. No Cursor: Configurações, MCP, e cole o bloco que a tela copia.",
    "",
    "A chave só lê a operação. Perguntar aqui dentro, sem chave, é a tela Análise.",
    "No diretório do ChatGPT a pessoa entra com a conta dela. A chave fica no Cursor.",
  ].join("\n");
}

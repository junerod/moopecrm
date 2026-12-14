import { describe, expect, it } from "vitest";

import { LEITURAS_DA_ANALISE, PASSOS_DA_ANALISE } from "@/lib/analise/leituras";
import { instrucaoDaAnalise, rotulosDasConsultas, textoDoRetrato } from "@/lib/analise/retrato";
import {
  blocoDoCursor,
  ESCOPOS_DE_LEITURA,
  linhaDoCabecalho,
  MARCADOR_DA_CHAVE,
  passosDoChatGpt,
  passosDoClaude,
  textoDoRecado,
  urlDoMcp,
} from "@/lib/mcp/conexao";
import { BLOCKED_TOOL_IDS } from "@/lib/agent-engine/edge/crm/mcp-tools";
import { TETO_TOOLS_POR_AGENTE } from "@/lib/mcp/tools/selecao-por-pacote";
import { TOOL_CATALOG } from "@/lib/mcp/tools/catalog";

describe("porta MCP para quem está fora", () => {
  it("monta o endereço sem barra duplicada", () => {
    expect(urlDoMcp("https://crm.exemplo.com")).toBe("https://crm.exemplo.com/api/mcp");
    expect(urlDoMcp("https://crm.exemplo.com/")).toBe("https://crm.exemplo.com/api/mcp");
  });

  it("a chave de leitura não inclui escrita", () => {
    expect(ESCOPOS_DE_LEITURA).toContain("mcp:read");
    expect(ESCOPOS_DE_LEITURA.join(" ")).not.toMatch(/write/);
  });

  it("o recado leva o endereço e deixa a chave de fora", () => {
    const url = "https://crm.exemplo.com/api/mcp";
    const recado = textoDoRecado(url);
    expect(recado).toContain(url);
    expect(recado).toContain("Configurações");
    expect(recado).toContain("MCP");
    expect(recado).not.toMatch(/menu Análise/);
    expect(recado).not.toContain(MARCADOR_DA_CHAVE);
    expect(recado).not.toMatch(/Bearer /);
    expect(recado.toLowerCase()).not.toContain("deskcomm");
  });

  it("explica ChatGPT e Claude pela chave, sem prometer OAuth", () => {
    const gpt = passosDoChatGpt().flatMap((p) => p.partes).join(" ");
    const claude = passosDoClaude().flatMap((p) => p.partes).join(" ");
    expect(gpt).toMatch(/Plugins|chatgpt\.com/);
    expect(gpt).toMatch(/OAuth/);
    expect(gpt).toMatch(/\bcrm\b/);
    expect(gpt).toMatch(/registro dinâmico/);
    expect(gpt).not.toMatch(/cole o cabeçalho|Bearer seguido/);
    expect(claude).toMatch(/Claude/);
    expect(claude).toMatch(/Authorization|bloco/);
    expect(`${gpt} ${claude}`.toLowerCase()).not.toContain("deskcomm");
    expect(linhaDoCabecalho("dsk_teste")).toBe("Authorization: Bearer dsk_teste");
  });

  it("o bloco do Cursor pede o endereço e a chave no cabeçalho", () => {
    const bloco = JSON.parse(blocoDoCursor("https://crm.exemplo.com/api/mcp", "dsk_teste")) as {
      mcpServers: { crm: { url: string; headers: { Authorization: string } } };
    };
    expect(bloco.mcpServers.crm.url).toBe("https://crm.exemplo.com/api/mcp");
    expect(bloco.mcpServers.crm.headers.Authorization).toBe("Bearer dsk_teste");
    expect(blocoDoCursor("https://crm.exemplo.com/api/mcp", MARCADOR_DA_CHAVE)).toContain(
      MARCADOR_DA_CHAVE,
    );
  });
});

describe("leituras da análise", () => {
  it("só lê, cabe no teto e existe no catálogo", () => {
    expect(LEITURAS_DA_ANALISE.length).toBeLessThanOrEqual(TETO_TOOLS_POR_AGENTE);
    expect(PASSOS_DA_ANALISE).toBeLessThanOrEqual(8);
    const porNome = new Map(TOOL_CATALOG.map((t) => [t.name, t]));
    for (const nome of LEITURAS_DA_ANALISE) {
      const entrada = porNome.get(nome);
      expect(entrada, nome).toBeTruthy();
      expect(entrada?.category, nome).toBe("read");
      expect(BLOCKED_TOOL_IDS.has(nome), nome).toBe(false);
    }
  });
});

describe("retrato travado", () => {
  const retrato = textoDoRetrato({
    periodo: "7d",
    fila: 3,
    conversasAbertas: 8,
    semProximaAcao: 2,
    atrasadas: 1,
    leadsNovos: 4,
    ganhos: 5,
    perdidos: 6,
    funil: [
      { etapa: "Negociando", quantidade: 7 },
      { etapa: "Contrato", quantidade: 0 },
    ],
  });

  it("carrega os números e separa o funil aberto do período", () => {
    expect(retrato).toContain("Fila agora: 3.");
    expect(retrato).toContain("Ganhos no período: 5.");
    expect(retrato).toContain("- Negociando: 7");
    expect(retrato).toContain("não muda com o período");
  });

  it("a instrução proíbe reescrever o retrato e agir", () => {
    const texto = instrucaoDaAnalise(retrato);
    expect(texto).toContain("Fila agora: 3.");
    expect(texto).toMatch(/Não os reescreva/);
    expect(texto).toMatch(/não mova negócio/i);
    expect(texto).not.toMatch(/deskcomm/i);
  });

  it("sem retrato, a instrução manda não inventar contagem", () => {
    expect(instrucaoDaAnalise(null)).toMatch(/Não invente fila/);
  });

  it("traduz o nome da ferramenta para o rótulo, uma vez", () => {
    expect(
      rotulosDasConsultas(["crm_get_queue_status", "crm_get_queue_status", "desconhecida"], (nome) =>
        nome === "crm_get_queue_status" ? "Ver a fila de atendimento" : undefined,
      ),
    ).toEqual(["Ver a fila de atendimento", "desconhecida"]);
  });
});

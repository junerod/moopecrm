import { describe, expect, it } from "vitest";

import { DEFAULT_AGENT_VOICE_CONFIG, type AgentVoiceConfig } from "./config";
import {
  clientePediuParaNaoOuvirAudio,
  contemDadosVisuais,
  decidirEntregaDeVoz,
} from "./decisor";

function cfg(overrides: Partial<AgentVoiceConfig> = {}): AgentVoiceConfig {
  return {
    ...DEFAULT_AGENT_VOICE_CONFIG,
    enabled: true,
    modo: "inteligente",
    ...overrides,
  };
}

describe("decidirEntregaDeVoz (Maestro de Entrega)", () => {
  it("mantém texto quando voz está desligada ou modo é somente_texto", () => {
    const r1 = decidirEntregaDeVoz({
      config: cfg({ enabled: false }),
      textoAprovado: "Oi! Tudo bem por aí? Posso te ajudar agora mesmo.",
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(r1).toEqual({ acao: "texto", motivo: "voz_desligada" });

    const r2 = decidirEntregaDeVoz({
      config: cfg({ modo: "somente_texto" }),
      textoAprovado: "Oi! Tudo bem por aí? Posso te ajudar agora mesmo.",
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(r2).toEqual({ acao: "texto", motivo: "modo_somente_texto" });
  });

  it("respeita imediatamente quando o cliente diz que não pode ouvir áudio", () => {
    expect(
      clientePediuParaNaoOuvirAudio(
        "Estou em reunião, não posso ouvir áudio agora",
      ),
    ).toBe(true);
    expect(clientePediuParaNaoOuvirAudio("Prefiro texto por favor")).toBe(true);
    expect(
      clientePediuParaNaoOuvirAudio("Pode me mandar um áudio explicando?"),
    ).toBe(false);

    const r = decidirEntregaDeVoz({
      config: cfg({ modo: "sempre_audio" }),
      textoAprovado: "Claro! Posso te explicar os detalhes do plano.",
      ultimaEntrada: {
        type: "text",
        body: "Tô no trabalho, não consigo ouvir áudio",
      },
      usadosNoMes: 0,
    });
    expect(r).toEqual({ acao: "texto", motivo: "cliente_pediu_texto" });
  });

  it("no modo espelhar_cliente só manda áudio se o cliente mandou áudio", () => {
    const c = cfg({ modo: "espelhar_cliente" });
    const quandoTexto = decidirEntregaDeVoz({
      config: c,
      textoAprovado: "Oi! Claro, posso te ajudar com isso agora.",
      ultimaEntrada: { type: "text", body: "Oi, quero orçamento" },
      usadosNoMes: 0,
    });
    expect(quandoTexto).toEqual({
      acao: "texto",
      motivo: "espelhar_cliente_escreveu",
    });

    const quandoAudio = decidirEntregaDeVoz({
      config: c,
      textoAprovado: "Oi! Claro, posso te ajudar com isso agora.",
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(quandoAudio.acao).toBe("audio");
  });

  it("protege valores, links, Pix e listas conforme regra_valores", () => {
    const textoComPreco =
      "O valor do plano completo fica em R$ 1.850,00 com cobertura total.";
    expect(contemDadosVisuais(textoComPreco)).toBe(true);
    expect(contemDadosVisuais("Acesse https://exemplo.com/oferta")).toBe(true);
    expect(contemDadosVisuais("Segue a chave Pix para pagamento")).toBe(true);
    expect(
      contemDadosVisuais("Oi! Tudo bem? Como posso te ajudar hoje?"),
    ).toBe(false);

    const combo = decidirEntregaDeVoz({
      config: cfg({ regra_valores: "combo" }),
      textoAprovado: textoComPreco,
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(combo.acao).toBe("combo");
    if (combo.acao === "combo") {
      expect(combo.textoPrincipal).toBe(textoComPreco);
      expect(combo.textoFaladoCurto.length).toBeGreaterThan(10);
    }

    const soTexto = decidirEntregaDeVoz({
      config: cfg({ regra_valores: "somente_texto" }),
      textoAprovado: textoComPreco,
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(soTexto).toEqual({ acao: "texto", motivo: "valores_somente_texto" });

    const ambos = decidirEntregaDeVoz({
      config: cfg({ regra_valores: "audio_e_texto" }),
      textoAprovado: textoComPreco,
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(ambos.acao).toBe("audio");
    if (ambos.acao === "audio") {
      expect(ambos.enviarTextoTambem).toBe(true);
    }
  });

  it("respeita limite mensal e limites de tamanho de texto", () => {
    const semQuota = decidirEntregaDeVoz({
      config: cfg({ limite_mensal_audios: 100 }),
      textoAprovado: "Oi! Tudo ótimo por aqui, como posso te ajudar?",
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 100,
    });
    expect(semQuota).toEqual({
      acao: "texto",
      motivo: "limite_mensal_atingido",
    });

    const curtoDemais = decidirEntregaDeVoz({
      config: cfg(),
      textoAprovado: "Ok!",
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(curtoDemais).toEqual({ acao: "texto", motivo: "texto_muito_curto" });

    const longoDemais = decidirEntregaDeVoz({
      config: cfg({ max_chars_audio: 120 }),
      textoAprovado: "A".repeat(200),
      ultimaEntrada: { type: "audio" },
      usadosNoMes: 0,
    });
    expect(longoDemais).toEqual({ acao: "texto", motivo: "texto_muito_longo" });
  });
});

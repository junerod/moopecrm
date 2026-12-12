import { describe, expect, it } from "vitest";

import { custoCentsDaDuracao, usoDoCorpo } from "@/lib/messaging/media/transcription";
import { pedidoDeTranscricao } from "@/lib/messaging/media/transcricao-atendente";

const audio = {
  direction: "inbound",
  type: "audio",
  media_storage_path: "org/c/a.ogg",
  media_derived_status: null,
  media_derived_text: null,
};

describe("transcrição só do áudio recebido", () => {
  it("áudio de entrada sem texto pede transcrição", () => {
    expect(pedidoDeTranscricao(audio)).toBe("pedir");
  });

  it("texto já gravado não cobra de novo", () => {
    expect(
      pedidoDeTranscricao({
        ...audio,
        media_derived_status: "ready",
        media_derived_text: "quero a Spin de sexta",
      }),
    ).toBe("pronto");
  });

  it("áudio que o atendente enviou não transcreve", () => {
    expect(pedidoDeTranscricao({ ...audio, direction: "outbound" })).toBe("recusar");
  });

  it("mensagem de texto não transcreve", () => {
    expect(pedidoDeTranscricao({ ...audio, type: "text" })).toBe("recusar");
  });

  it("áudio apagado não transcreve", () => {
    expect(pedidoDeTranscricao({ ...audio, revoked_at: "2026-12-12T00:00:00Z" })).toBe("recusar");
  });
});

describe("custo da transcrição", () => {
  it("lê tokens quando a API manda, e duração quando cobra por minuto", () => {
    expect(
      usoDoCorpo({
        text: "oi",
        usage: { type: "tokens", input_tokens: 14, output_tokens: 3 },
      }),
    ).toEqual({ inputTokens: 14, outputTokens: 3, seconds: null });
    expect(usoDoCorpo({ text: "oi", usage: { type: "duration", seconds: 60 } })).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      seconds: 60,
    });
    expect(usoDoCorpo({ text: "oi" })).toEqual({ inputTokens: 0, outputTokens: 0, seconds: null });
  });

  it("um minuto de Whisper custa 0,6 centavo de dólar", () => {
    expect(custoCentsDaDuracao(60)).toBe(0.6);
    expect(custoCentsDaDuracao(null)).toBeNull();
  });
});

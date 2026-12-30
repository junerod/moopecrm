import { describe, expect, it, vi } from "vitest";

import { montarInstrucoesDeVoz, openAiTtsProvider } from "./tts-provider";

describe("openAiTtsProvider", () => {
  it("monta instruções em PT-BR com preset, extras e guia de pronúncia", () => {
    const inst = montarInstrucoesDeVoz({
      entonacao: "consultivo",
      instrucoes_extras: "Use pausas leves entre frases.",
      dicionario_pronuncia: [{ escrito: "FIPE", falar: "Fípe" }],
    });
    expect(inst).toContain("português do Brasil");
    expect(inst).toContain("Use pausas leves entre frases.");
    expect(inst).toContain('"FIPE" pronuncia-se "Fípe"');
  });

  it("envia payload correto para OpenAI gpt-4o-mini-tts em formato opus", async () => {
    const fakeBytes = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 1, 2, 3, 4]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(fakeBytes, {
        status: 200,
        headers: { "Content-Type": "audio/ogg" },
      }),
    );

    const provider = openAiTtsProvider(
      { apiKey: "sk-test-123" },
      fetchMock as unknown as typeof fetch,
    );

    const result = await provider.synthesize({
      text: "Oi! Tudo bem por aí? Acabei de conferir sua solicitação.",
      voice: "coral",
      speed: 1.05,
      instructions: "Fale naturalmente.",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/audio/speech");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer sk-test-123",
    );

    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody).toMatchObject({
      model: "gpt-4o-mini-tts",
      voice: "coral",
      response_format: "opus",
      speed: 1.05,
      instructions: "Fale naturalmente.",
    });

    expect(result.mime).toBe("audio/ogg");
    expect(result.buffer.byteLength).toBe(fakeBytes.byteLength);
    expect(result.estimatedDurationSec).toBeGreaterThanOrEqual(1);
  });

  it("propaga erro quando a API retorna status não-2xx", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("invalid api key", { status: 401 }),
    );
    const provider = openAiTtsProvider(
      { apiKey: "sk-bad" },
      fetchMock as unknown as typeof fetch,
    );

    await expect(
      provider.synthesize({
        text: "Olá",
        voice: "coral",
        speed: 1,
        instructions: "Natural",
      }),
    ).rejects.toThrow("tts_openai_401");
  });
});

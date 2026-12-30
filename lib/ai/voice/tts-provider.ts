/**
 * Camada plugável de síntese de voz (TTS).
 *
 * Implementação v1: OpenAI `gpt-4o-mini-tts` com saída nativa `opus` (OGG/Opus
 * pronto para nota de voz no WhatsApp, sem FFmpeg e sem tocar o disco da VPS).
 * A interface `TtsProvider` permite plugar outros motores futuramente (Azure,
 * Google ou motor próprio local) sem alterar o runtime do agente nem a Inbox.
 */
import {
  buscarPresetDeEntonacao,
  type AgentVoiceConfig,
  type VozOpenAiId,
} from "./config";

export interface TtsSynthesizeInput {
  text: string;
  voice: VozOpenAiId;
  speed: number;
  instructions: string;
}

export interface TtsSynthesizeResult {
  buffer: Buffer;
  mime: "audio/ogg";
  provider: string;
  model: string;
  voice: VozOpenAiId;
  chars: number;
  estimatedDurationSec: number;
}

export interface TtsProvider {
  synthesize(input: TtsSynthesizeInput): Promise<TtsSynthesizeResult>;
}

export interface OpenAiTtsCreds {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

const DEFAULT_BASE = "https://api.openai.com";
const DEFAULT_MODEL = "gpt-4o-mini-tts";
const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Monta as instruções de prosódia/atuação enviadas ao `gpt-4o-mini-tts`.
 * Foca em naturalidade de conversa brasileira real no WhatsApp.
 */
export function montarInstrucoesDeVoz(config: Pick<
  AgentVoiceConfig,
  "entonacao" | "instrucoes_extras" | "dicionario_pronuncia"
>): string {
  const preset = buscarPresetDeEntonacao(config.entonacao);
  const partes: string[] = [
    "Idioma obrigatório: português do Brasil (pt-BR), sotaque brasileiro natural e neutro.",
    preset.direcao,
    "Evite entonação mecânica, pausas exageradas ou ênfase artificial de comercial. " +
      "Respeite perguntas com curva melódica natural de dúvida e finalize frases com fechamento calmo.",
  ];

  if (config.dicionario_pronuncia.length > 0) {
    const regras = config.dicionario_pronuncia
      .slice(0, 15)
      .map((d) => `"${d.escrito}" pronuncia-se "${d.falar}"`)
      .join("; ");
    partes.push(`Regras de pronúncia da empresa: ${regras}.`);
  }

  const extras = config.instrucoes_extras.trim();
  if (extras) {
    partes.push(`Ajuste de estilo definido pela empresa: ${extras}`);
  }

  return partes.join(" ");
}

export function openAiTtsProvider(
  creds: OpenAiTtsCreds,
  fetchImpl: typeof fetch = fetch,
): TtsProvider {
  const base = (creds.baseUrl ?? DEFAULT_BASE).replace(/\/$/, "");
  const model = creds.model ?? DEFAULT_MODEL;
  const timeoutMs = creds.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return {
    async synthesize(input) {
      const texto = input.text.trim();
      if (!texto) {
        throw new Error("tts_empty_text");
      }
      const speed = Math.min(1.2, Math.max(0.85, Number(input.speed) || 1));

      const res = await fetchImpl(`${base}/v1/audio/speech`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          voice: input.voice,
          input: texto,
          instructions: input.instructions,
          speed,
          response_format: "opus",
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        const errSnippet = await res.text().catch(() => "");
        throw new Error(
          `tts_openai_${res.status}${errSnippet ? `: ${errSnippet.slice(0, 160)}` : ""}`,
        );
      }

      const arrayBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.byteLength === 0) {
        throw new Error("tts_empty_audio");
      }

      // Estimativa conservadora: ~13 caracteres por segundo de fala PT-BR ajustada pela velocidade.
      const estimatedDurationSec = Math.max(
        1,
        Math.round((texto.length / (13 * speed)) * 10) / 10,
      );

      return {
        buffer,
        mime: "audio/ogg",
        provider: "openai",
        model,
        voice: input.voice,
        chars: texto.length,
        estimatedDurationSec,
      };
    },
  };
}

/**
 * Transcrição de áudio plugável (Onda 3). Default: API speech-to-text
 * OpenAI-compatível (Whisper) via BYOK. O derivado é texto → alimenta QUALQUER
 * modelo de chat (camada universal). Um backend mlx-whisper local implementa a
 * mesma interface para self-host em Apple Silicon (fora deste MVP).
 */
export interface TranscriptionProvider {
  transcribe(audio: Buffer, mime: string): Promise<string>;
}

export interface TranscriptionCreds {
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

const DEFAULT_BASE = "https://api.openai.com";
const DEFAULT_MODEL = "whisper-1";

function extFor(mime: string): string {
  const base = mime.split(";")[0]!.trim().toLowerCase();
  if (base.includes("ogg")) return "ogg";
  if (base.includes("mpeg") || base.includes("mp3")) return "mp3";
  if (base.includes("mp4") || base.includes("m4a")) return "m4a";
  if (base.includes("webm")) return "webm";
  if (base.includes("wav")) return "wav";
  return "bin";
}

export function apiTranscriptionProvider(
  creds: TranscriptionCreds,
  fetchImpl: typeof fetch = fetch,
): TranscriptionProvider {
  const base = creds.baseUrl ?? DEFAULT_BASE;
  const model = creds.model ?? DEFAULT_MODEL;
  return {
    async transcribe(audio, mime) {
      const form = new FormData();
      form.append("model", model);
      form.append(
        "file",
        new Blob([new Uint8Array(audio)], { type: mime.split(";")[0]!.trim() }),
        `audio.${extFor(mime)}`,
      );
      const res = await fetchImpl(`${base}/v1/audio/transcriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${creds.apiKey}` },
        body: form,
      });
      if (!res.ok) throw new Error(`transcription_${res.status}`);
      const json = (await res.json()) as { text?: string };
      return json.text ?? "";
    },
  };
}

export interface UsoDaTranscricao {
  inputTokens: number;
  outputTokens: number;
  seconds: number | null;
}

/** O que a OpenAI devolve em `usage`. Sem campo, não inventa token. */
export function usoDoCorpo(body: unknown): UsoDaTranscricao {
  const uso = body && typeof body === "object" ? (body as { usage?: unknown }).usage : null;
  if (!uso || typeof uso !== "object") {
    return { inputTokens: 0, outputTokens: 0, seconds: null };
  }
  const u = uso as {
    type?: string;
    seconds?: number;
    input_tokens?: number;
    output_tokens?: number;
  };
  const seconds = typeof u.seconds === "number" && u.seconds > 0 ? u.seconds : null;
  const inputTokens = Number.isFinite(u.input_tokens) ? Math.max(0, Math.floor(u.input_tokens!)) : 0;
  const outputTokens = Number.isFinite(u.output_tokens) ? Math.max(0, Math.floor(u.output_tokens!)) : 0;
  return { inputTokens, outputTokens, seconds };
}

/**
 * Whisper cobra por minuto (US$ 0,006). `cost_cents` é centavo de dólar.
 * Sem duração, o custo fica desconhecido — zero inventado pareceria de graça.
 */
export function custoCentsDaDuracao(seconds: number | null): number | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.round(seconds * 0.01 * 10000) / 10000;
}

export async function transcreverAudioOpenAi(
  creds: TranscriptionCreds,
  audio: Buffer,
  mime: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ text: string; model: string; uso: UsoDaTranscricao; costCents: number | null }> {
  const base = creds.baseUrl ?? DEFAULT_BASE;
  const model = creds.model ?? DEFAULT_MODEL;
  const form = new FormData();
  form.append("model", model);
  form.append(
    "file",
    new Blob([new Uint8Array(audio)], { type: mime.split(";")[0]!.trim() }),
    `audio.${extFor(mime)}`,
  );
  const res = await fetchImpl(`${base}/v1/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${creds.apiKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`transcription_${res.status}`);
  const json = (await res.json()) as { text?: string };
  const uso = usoDoCorpo(json);
  return {
    text: json.text ?? "",
    model,
    uso,
    costCents: custoCentsDaDuracao(uso.seconds),
  };
}

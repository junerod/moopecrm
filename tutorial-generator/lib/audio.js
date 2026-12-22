import fs from "node:fs";
import path from "node:path";
import { config } from "../config/tutorial.config.js";
import { log } from "./log.js";

/** Estima duração da narração sem TTS (somente TTS_PROVIDER=none). */
export function estimateNarrationMs(text = "") {
  const chars = String(text || "").trim().length;
  if (!chars) return 600;
  const raw = (chars / config.charsPerSecondEstimate) * 1000 + config.narrationPaddingMs;
  return Math.min(config.maxStepMs, Math.max(config.minStepMs, Math.round(raw)));
}

/**
 * Lê duração REAL de um arquivo de áudio via ffprobe (fase C+).
 * Retorna null se indisponível.
 */
export async function probeAudioDurationMs(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const { spawn } = await import("node:child_process");
    const ms = await new Promise((resolve) => {
      const p = spawn(
        "ffprobe",
        ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
        { stdio: ["ignore", "pipe", "pipe"] }
      );
      let out = "";
      p.stdout.on("data", (d) => (out += d.toString()));
      p.on("close", (code) => {
        if (code !== 0) return resolve(null);
        const sec = Number(out.trim());
        resolve(Number.isFinite(sec) ? Math.round(sec * 1000) : null);
      });
      p.on("error", () => resolve(null));
    });
    return ms;
  } catch {
    return null;
  }
}

/**
 * Interface TTS desacoplada.
 * generateSpeech(text, { index, outDir, provider })
 *
 * Retorno padronizado:
 * { provider, path, durationMs }
 *
 * Fase A/B: provider "none" → path=null + durationMs estimado.
 * Fase C: gera audio/NNN.mp3 e durationMs via ffprobe.
 */
export async function generateSpeech(text, options = {}) {
  const provider = (options.provider || config.ttsProvider || "none").toLowerCase();
  const index = options.index || 1;
  const outDir = options.outDir;
  const pad = String(index).padStart(3, "0");

  if (provider === "none") {
    return {
      provider: "none",
      path: null,
      durationMs: estimateNarrationMs(text),
      index,
    };
  }

  // Hook futuro — não implementar TTS ainda
  if (outDir) {
    const audioDir = path.join(outDir, "audio");
    fs.mkdirSync(audioDir, { recursive: true });
    const target = path.join(audioDir, `${pad}.mp3`);
    throw new Error(
      `TTS_PROVIDER=${provider} ainda não implementado (destino previsto: ${target}). Use TTS_PROVIDER=none.`
    );
  }
  throw new Error(`TTS_PROVIDER=${provider} ainda não implementado. Use TTS_PROVIDER=none.`);
}

/**
 * Pré-gera metadados de áudio para TODOS os steps (timeline determinística).
 * Steps skipped/optional sem seletor ainda não são conhecidos aqui — duração
 * é calculada; skip real ocorre na execução.
 */
export async function prepareAllSpeech(tutorial, outDir) {
  const items = [];
  for (let i = 0; i < tutorial.steps.length; i++) {
    const step = tutorial.steps[i];
    const speech = await generateSpeech(step.narration || "", {
      index: i + 1,
      outDir,
    });
    // Se já existir mp3 (fase C), preferir duração real
    let durationMs = speech.durationMs;
    if (speech.path) {
      const real = await probeAudioDurationMs(speech.path);
      if (real) {
        durationMs = real;
        log("TTS", `duração real step ${String(i + 1).padStart(3, "0")}: ${(real / 1000).toFixed(2)}s`);
      }
    } else if (config.ttsProvider === "none" && String(step.narration || "").trim()) {
      log("TTS", `estimado step ${String(i + 1).padStart(3, "0")}: ${(durationMs / 1000).toFixed(2)}s (provider=none)`);
    }
    items.push({
      stepIndex: i + 1,
      label: step.label || step.action || `step-${i + 1}`,
      step,
      durationMs,
      audioPath: speech.path,
      provider: speech.provider,
    });
  }
  return items;
}

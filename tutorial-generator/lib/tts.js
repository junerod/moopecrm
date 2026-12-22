import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { config } from "../config/tutorial.config.js";
import { log } from "./log.js";
import { CLOSING_PHRASE, CLOSING_TTS_INSTRUCTIONS } from "./script-rules.js";

/** Sempre a mesma pronúncia: MUPE (dois O com som de U). */
export const MOOPE_PRONUNCIATION =
  "A marca escrita MOOPE se fala sempre MUPE. Os dois O têm som de U: MU-pe. Nunca môpe, múpi, mópi, moópi nem soletre M-O-O-P-E. A marca escrita Asaas se fala Asas, como asas de passarinho no plural. Nunca a-sá-as nem soletrado.";

/** Texto enviado ao TTS: MOOPE vira Mupe; Asaas vira Asas (asas de passarinho). */
export function speakableNarration(text) {
  return String(text || "")
    .replace(/\bMOOPE\b/g, "Mupe")
    .replace(/\bAsaas\b/gi, "Asas");
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error((err || `${cmd} failed`).slice(-1000)))));
    p.on("error", reject);
  });
}

export async function probeAudioDurationMs(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  return new Promise((resolve) => {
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
}

export function estimateNarrationMs(text = "") {
  const chars = String(text || "").trim().length;
  if (!chars) return 500;
  const raw = (chars / config.charsPerSecondEstimate) * 1000 + config.narrationPaddingMs;
  return Math.min(config.maxStepMs, Math.max(config.minStepMs, Math.round(raw)));
}

export function ttsCacheKey(text, ttsCfg = config.tts) {
  const payload = [
    ttsCfg.provider,
    ttsCfg.language,
    ttsCfg.voice,
    ttsCfg.openaiModel || "",
    String(ttsCfg.rate),
    String(ttsCfg.speed),
    String(ttsCfg.instructions || "").slice(0, 200),
    MOOPE_PRONUNCIATION,
    String(text || "").trim(),
  ].join("|");
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 24);
}

async function synthesizeMacos(text, outMp3, ttsCfg) {
  const aiff = outMp3.replace(/\.mp3$/i, ".aiff");
  await run("say", ["-v", ttsCfg.voice, "-r", String(ttsCfg.rate), "-o", aiff, text]);
  await run("ffmpeg", ["-y", "-i", aiff, "-ar", "48000", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "2", outMp3]);
  try {
    fs.unlinkSync(aiff);
  } catch {
    /* ignore */
  }
}

async function synthesizeOpenAI(text, outMp3, ttsCfg) {
  const key = ttsCfg.openaiApiKey;
  if (!key) throw new Error("OPENAI_API_KEY não configurada (tutorial-generator/.env ou backend/.env)");

  const body = {
    model: ttsCfg.openaiModel || "gpt-4o-mini-tts",
    voice: ttsCfg.voice || "coral",
    input: text,
    response_format: "mp3",
  };
  // gpt-4o-mini-tts aceita instructions (tom natural)
  if (String(ttsCfg.openaiModel || "").includes("gpt-4o")) {
    body.instructions = [MOOPE_PRONUNCIATION, ttsCfg.instructions].filter(Boolean).join(" ");
  }
  // tts-1 / tts-1-hd usam speed
  if (ttsCfg.speed && ttsCfg.speed !== 1 && !String(ttsCfg.openaiModel || "").includes("gpt-4o")) {
    body.speed = Math.min(1.2, Math.max(0.85, Number(ttsCfg.speed) || 1));
  }

  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI TTS HTTP ${res.status}: ${errText.slice(0, 400)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outMp3, buf);
  // normaliza 48k mono
  const tmp = outMp3.replace(/\.mp3$/i, ".norm.mp3");
  await run("ffmpeg", ["-y", "-i", outMp3, "-ar", "48000", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "2", tmp]);
  fs.renameSync(tmp, outMp3);
}

async function synthesizeNone(text, outMp3) {
  const ms = estimateNarrationMs(text);
  const sec = Math.max(0.4, ms / 1000);
  await run("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `anullsrc=r=48000:cl=mono`,
    "-t",
    String(sec),
    "-c:a",
    "libmp3lame",
    "-q:a",
    "9",
    outMp3,
  ]);
}

/**
 * Interface desacoplada.
 * @returns {{ provider, path, durationMs, cacheHit, index }}
 */
export async function generateSpeech(text, options = {}) {
  const ttsCfg = { ...config.tts, ...(options.tts || {}) };
  const provider = (options.provider || ttsCfg.provider || "none").toLowerCase();
  const index = options.index || 1;
  const force = options.force === true;
  const outDir = options.outDir;
  if (!outDir) throw new Error("generateSpeech exige outDir");

  const audioDir = path.join(outDir, "audio");
  const cacheDir = config.paths.ttsCache;
  fs.mkdirSync(audioDir, { recursive: true });
  fs.mkdirSync(cacheDir, { recursive: true });

  const pad = String(index).padStart(3, "0");
  const dest = path.join(audioDir, `${pad}.mp3`);
  const trimmed = speakableNarration(String(text || "").trim());

  if (!trimmed) {
    return { provider, path: null, durationMs: 400, cacheHit: false, index, empty: true };
  }

  if (provider === "elevenlabs") {
    throw new Error("TTS_PROVIDER=elevenlabs ainda sem Voice ID configurado. Use openai ou macos.");
  }

  const key = ttsCacheKey(trimmed, { ...ttsCfg, provider });
  const cacheFile = path.join(cacheDir, `${provider}_${key}.mp3`);

  let cacheHit = false;
  if (!force && fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 200) {
    fs.copyFileSync(cacheFile, dest);
    cacheHit = true;
    log("TTS", `${pad} cache hit`);
  } else {
    log("TTS", `${pad} generating (${provider}/${ttsCfg.voice})...`);
    const tmp = path.join(cacheDir, `tmp_${pad}_${Date.now()}.mp3`);
    if (provider === "openai") {
      await synthesizeOpenAI(trimmed, tmp, ttsCfg);
    } else if (provider === "macos") {
      await synthesizeMacos(trimmed, tmp, ttsCfg);
    } else if (provider === "none") {
      await synthesizeNone(trimmed, tmp);
    } else {
      throw new Error(`TTS_PROVIDER desconhecido: ${provider}`);
    }
    fs.copyFileSync(tmp, cacheFile);
    fs.copyFileSync(tmp, dest);
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }

  let durationMs = await probeAudioDurationMs(dest);
  if (!durationMs) durationMs = estimateNarrationMs(trimmed);
  log("TTS", `${pad} ${(durationMs / 1000).toFixed(2)}s${cacheHit ? " (cache)" : ""}`);

  return { provider, path: dest, durationMs, cacheHit, index };
}

/**
 * Gera TTS só para steps válidos (não skipped).
 * Reindexa arquivos 001, 002... na ordem da timeline.
 */
export async function generateSpeechForSteps(stepsPlan, outDir, { force = false, tts } = {}) {
  const results = [];
  let audioIndex = 0;
  for (const item of stepsPlan) {
    if (item.skipped) {
      results.push({
        ...item,
        audioPath: null,
        durationMs: 0,
        audioIndex: null,
      });
      continue;
    }
    const narration = item.step.narration || "";
    if (!String(narration).trim()) {
      results.push({
        ...item,
        audioPath: null,
        durationMs: Math.max(400, Number(item.step.durationMs) || 2200),
        audioIndex: null,
      });
      continue;
    }
    audioIndex += 1;
    const isClosing =
      item.step.closing === true || String(narration).includes(CLOSING_PHRASE);
    const ttsForStep = isClosing
      ? {
          ...tts,
          instructions: [tts?.instructions || config.tts.instructions, CLOSING_TTS_INSTRUCTIONS]
            .filter(Boolean)
            .join(" "),
        }
      : tts;
    const speech = await generateSpeech(narration, {
      index: audioIndex,
      outDir,
      force,
      tts: ttsForStep,
    });
    results.push({
      ...item,
      audioPath: speech.path,
      durationMs: speech.durationMs,
      audioIndex,
      cacheHit: speech.cacheHit,
      provider: speech.provider,
    });
  }
  return results;
}

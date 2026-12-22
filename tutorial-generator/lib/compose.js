import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { log } from "./log.js";
import { probeAudioDurationMs } from "./tts.js";
import { config } from "../config/tutorial.config.js";

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error((err || `${cmd} fail`).slice(-1200)))));
    p.on("error", reject);
  });
}

/**
 * Monta narration.mp3 na ordem da timeline (com silêncios pre/post).
 */
export async function composeNarration(timeline, outDir) {
  const audioDir = path.join(outDir, "audio");
  const listFile = path.join(outDir, "narration-concat.txt");
  const outMp3 = path.join(outDir, "narration.mp3");
  const parts = [];

  fs.mkdirSync(outDir, { recursive: true });

  for (const e of timeline.entries) {
    if (e.prePauseMs > 0) {
      const sil = path.join(outDir, `silence-pre-${e.index}.mp3`);
      await makeSilence(sil, e.prePauseMs);
      parts.push(sil);
    }
    if (e.audioFile) {
      parts.push(path.join(audioDir, e.audioFile));
    } else if (e.audioDurationMs > 0) {
      const sil = path.join(outDir, `silence-body-${e.index}.mp3`);
      await makeSilence(sil, e.audioDurationMs);
      parts.push(sil);
    }
    if (e.postPauseMs > 0) {
      const sil = path.join(outDir, `silence-post-${e.index}.mp3`);
      await makeSilence(sil, e.postPauseMs);
      parts.push(sil);
    }
  }

  if (!parts.length) throw new Error("Nenhum áudio para compor narration");

  // Folga final — evita corte abrupto da última frase no player
  const tailSil = path.join(outDir, "silence-tail.mp3");
  await makeSilence(tailSil, 700);
  parts.push(tailSil);

  const listBody = parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n");
  fs.writeFileSync(listFile, listBody);

  await run("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listFile,
    "-c:a",
    "libmp3lame",
    "-ar",
    "48000",
    "-ac",
    "1",
    "-q:a",
    "2",
    outMp3,
  ]);

  // limpa silêncios temporários
  for (const p of parts) {
    if (path.basename(p).startsWith("silence-")) {
      try {
        fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  }
  try {
    fs.unlinkSync(listFile);
  } catch {
    /* ignore */
  }

  const durationMs = await probeAudioDurationMs(outMp3);
  log("AUDIO", `narration.mp3 ${(durationMs / 1000).toFixed(2)}s`);
  return { path: outMp3, durationMs };
}

async function makeSilence(filePath, ms) {
  const sec = Math.max(0.05, ms / 1000);
  await run("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=r=48000:cl=mono",
    "-t",
    String(sec),
    "-c:a",
    "libmp3lame",
    "-q:a",
    "9",
    filePath,
  ]);
}

/**
 * Combina webm + narration → final.mp4 H.264/AAC.
 * Usa -shortest apenas se diferença for mínima; senão alinha pelo mais longo com pad.
 */
export async function composeFinalMp4(webmPath, narrationPath, outMp4, timelineTotalMs, frame = null) {
  const size = frame?.width && frame?.height ? `${frame.width}x${frame.height}` : "1920x1080";
  log("FFMPEG", `composing MP4 ${size}`);
  await run("ffmpeg", [
    "-y",
    "-i",
    webmPath,
    "-i",
    narrationPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-s",
    size,
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-shortest",
    "-movflags",
    "+faststart",
    outMp4,
  ]);

  // Se vídeo ficou muito mais curto que o áudio por -shortest, reencode sem shortest com t do timeline
  const { probeVideo } = await import("./video.js");
  const vmeta = await probeVideo(outMp4);
  const aDur = await probeAudioDurationMs(narrationPath);
  if (vmeta?.durationSec && aDur) {
    const diff = Math.abs(vmeta.durationSec * 1000 - aDur);
    if (diff > 500 && aDur > vmeta.durationSec * 1000 + 500) {
      log("FFMPEG", "recomposicao sem -shortest (áudio mais longo)");
      const tSec = Math.max(aDur, timelineTotalMs) / 1000;
      await run("ffmpeg", [
        "-y",
        "-i",
        webmPath,
        "-i",
        narrationPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-vf",
        `scale=${size.replace("x", ":")},tpad=stop_mode=clone:stop_duration=8`,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-t",
        String(tSec),
        "-movflags",
        "+faststart",
        outMp4,
      ]);
    }
  }

  log("FFMPEG", outMp4);
  return outMp4;
}

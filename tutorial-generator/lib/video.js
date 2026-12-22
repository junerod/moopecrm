import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { log } from "./log.js";

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-800) || `${cmd} exit ${code}`))));
    p.on("error", reject);
  });
}

export async function probeVideo(filePath) {
  const { spawn } = await import("node:child_process");
  return new Promise((resolve) => {
    const p = spawn(
      "ffprobe",
      ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-show_entries", "format=duration,size", "-of", "json", filePath],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let out = "";
    p.stdout.on("data", (d) => (out += d.toString()));
    p.on("close", () => {
      try {
        const j = JSON.parse(out);
        const s = j.streams?.[0] || {};
        const f = j.format || {};
        resolve({
          width: s.width,
          height: s.height,
          fps: s.r_frame_rate,
          durationSec: Number(f.duration) || null,
          sizeBytes: Number(f.size) || null,
        });
      } catch {
        resolve(null);
      }
    });
    p.on("error", () => resolve(null));
  });
}

/**
 * Remove lead-in branco no início da gravação Playwright (goto/paint).
 * Mantém raw-video.pretrim.webm como backup.
 */
export async function trimWhiteLeadIn(webmPath, { maxProbeSec = 12 } = {}) {
  const dir = path.dirname(webmPath);
  const pretrim = path.join(dir, "raw-video.pretrim.webm");
  const tmpOut = path.join(dir, "raw-video.trimmed.tmp.webm");
  const probePng = path.join(dir, "trim-probe.png");

  fs.copyFileSync(webmPath, pretrim);

  let cut = 0;
  for (let i = 0; i <= maxProbeSec * 4; i++) {
    const t = i * 0.25;
    try {
      await run("ffmpeg", ["-y", "-ss", String(t), "-i", pretrim, "-frames:v", "1", probePng]);
    } catch {
      break;
    }
    // média do centro via node raw — usa ffprobe+signal; fallback: tamanho arquivo
    const st = fs.statSync(probePng);
    // frames brancos comprimidos ficam muito pequenos (~8KB); conteúdo >100KB tipicamente
    if (st.size > 80000) {
      cut = Math.max(0, t - 0.2);
      break;
    }
  }

  try {
    fs.unlinkSync(probePng);
  } catch {
    /* ignore */
  }

  if (cut < 0.25) {
    log("VIDEO", "trim lead-in: desnecessário");
    return { cutSec: 0, path: webmPath };
  }

  return trimFromSec(webmPath, cut, { pretrimExists: true });
}

/** Corta o raw a partir de um instante conhecido (t0 da narração). */
export async function trimFromSec(webmPath, cutSec, { pretrimExists = false } = {}) {
  const dir = path.dirname(webmPath);
  const pretrim = path.join(dir, "raw-video.pretrim.webm");
  const tmpOut = path.join(dir, "raw-video.trimmed.tmp.webm");
  if (!pretrimExists) fs.copyFileSync(webmPath, pretrim);

  const cut = Math.max(0, Number(cutSec) || 0);
  if (cut < 0.2) {
    log("VIDEO", "trim âncora: desnecessário");
    return { cutSec: 0, path: webmPath };
  }

  log("VIDEO", `trim âncora: removendo ${cut.toFixed(2)}s iniciais`);
  await run("ffmpeg", [
    "-y",
    "-ss",
    String(cut),
    "-i",
    pretrim,
    "-c:v",
    "libvpx",
    "-quality",
    "good",
    "-cpu-used",
    "2",
    "-crf",
    "10",
    "-b:v",
    "8M",
    "-an",
    tmpOut,
  ]);
  fs.renameSync(tmpOut, webmPath);
  return { cutSec: cut, path: webmPath };
}

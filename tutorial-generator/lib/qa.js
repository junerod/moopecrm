import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { probeVideo } from "./video.js";
import { probeAudioDurationMs } from "./tts.js";
import { config } from "../config/tutorial.config.js";
import { log } from "./log.js";

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-800)))));
    p.on("error", reject);
  });
}

export async function runQa(outDir, timeline, frame = null) {
  const finalMp4 = path.join(outDir, "final.mp4");
  const narration = path.join(outDir, "narration.mp3");
  const qa = {
    ok: false,
    finalMp4,
    checks: {},
    at: new Date().toISOString(),
  };

  qa.checks.exists = fs.existsSync(finalMp4);
  qa.checks.nonEmpty = qa.checks.exists && fs.statSync(finalMp4).size > 10000;

  const v = await probeVideo(finalMp4);
  const aDur = await probeAudioDurationMs(narration);

  qa.video = v;
  qa.audioDurationMs = aDur;
  qa.timelineTotalMs = timeline?.totalMs ?? null;

  const expectW = Number(frame?.width) || 1920;
  const expectH = Number(frame?.height) || 1080;
  qa.expectedFrame = { width: expectW, height: expectH };
  qa.checks.resolution1920x1080 = v?.width === expectW && v?.height === expectH;
  qa.checks.hasDuration = !!(v?.durationSec && v.durationSec > 0);

  // codecs via ffprobe detalhado
  const codecs = await probeCodecs(finalMp4);
  qa.codecs = codecs;
  qa.checks.videoH264 = /h264|avc1/i.test(String(codecs.video || ""));
  qa.checks.audioAac = /aac/i.test(String(codecs.audio || ""));
  qa.checks.hasAudioTrack = !!codecs.audio;

  const diffMs =
    v?.durationSec && aDur ? Math.abs(Math.round(v.durationSec * 1000) - aDur) : null;
  qa.syncDiffMs = diffMs;
  qa.checks.syncOk = diffMs != null && diffMs <= config.syncToleranceMs;

  const blanks = await detectBlankStretches(finalMp4);
  qa.blanks = blanks;
  qa.checks.noBlankScreen = !blanks.hits.length;
  if (blanks.hits.length) {
    log(
      "QA",
      `TELA VAZIA ${blanks.hits.map((h) => `${h.kind} ${h.start.toFixed(1)}–${h.end.toFixed(1)}s`).join(" · ")}`
    );
  }

  qa.ok = Object.values(qa.checks).every(Boolean);

  fs.writeFileSync(path.join(outDir, "qa.json"), JSON.stringify(qa, null, 2));
  log(
    "QA",
    `video ${v?.durationSec?.toFixed?.(1) || "?"}s / audio ${aDur ? (aDur / 1000).toFixed(1) : "?"}s · diff ${diffMs ?? "?"}ms · ${qa.ok ? "OK" : "FAIL"}`
  );
  return qa;
}

async function probeCodecs(file) {
  return new Promise((resolve) => {
    const p = spawn(
      "ffprobe",
      ["-v", "error", "-show_entries", "stream=codec_type,codec_name", "-of", "json", file],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let out = "";
    p.stdout.on("data", (d) => (out += d.toString()));
    p.on("close", () => {
      try {
        const j = JSON.parse(out);
        const streams = j.streams || [];
        resolve({
          video: streams.find((s) => s.codec_type === "video")?.codec_name || null,
          audio: streams.find((s) => s.codec_type === "audio")?.codec_name || null,
        });
      } catch {
        resolve({ video: null, audio: null });
      }
    });
    p.on("error", () => resolve({ video: null, audio: null }));
  });
}

function parseBlackdetect(stderr) {
  const hits = [];
  const re = /black_start:([\d.]+)\s+black_end:([\d.]+)/g;
  let m;
  while ((m = re.exec(String(stderr || "")))) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    if (end - start < 1.2) continue;
    hits.push({ start, end, dur: end - start });
  }
  return hits;
}

async function ffmpegDetect(file, vf) {
  return new Promise((resolve) => {
    const p = spawn(
      "ffmpeg",
      ["-i", file, "-vf", vf, "-an", "-f", "null", "-"],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let err = "";
    p.stderr.on("data", (d) => {
      err += d.toString();
    });
    p.on("close", () => resolve(parseBlackdetect(err)));
    p.on("error", () => resolve([]));
  });
}

/** Faixas brancas/pretas >1.2s — voz sem tela. */
export async function detectBlankStretches(finalMp4) {
  const black = await ffmpegDetect(finalMp4, "blackdetect=d=1.5:pix_th=0.02");
  const white = await ffmpegDetect(finalMp4, "negate,blackdetect=d=1.2:pix_th=0.06");
  const hits = [
    ...black.map((h) => ({ ...h, kind: "preto" })),
    ...white.map((h) => ({ ...h, kind: "branco" })),
  ].sort((a, b) => a.start - b.start);
  return { hits, black, white };
}

/** Extrai frames-chave para inspeção rápida. */
export async function extractQaFrames(finalMp4, outDir, timeline) {
  const dir = path.join(outDir, "qa-frames");
  fs.mkdirSync(dir, { recursive: true });
  const picks = [{ name: "01-inicio", t: 1.2 }];

  const find = (re) => timeline.entries.find((e) => re.test(e.label || "") || re.test(e.selector || ""));
  const add = (name, entry, offset = 0.8) => {
    if (entry) picks.push({ name, t: entry.start + offset });
  };
  add("02-dashboard", find(/Dashboard|header/i));
  add("03-alertas", find(/Alertas|dashboard-alertas/i));
  add("04-menu", find(/Menu lateral|sidebar/i));
  add("05-rastreamento", find(/Rastreamento|menu-rastreamento/i));
  add("06-frota", find(/Abrir Frota|menu-frota|^Frota$/i));
  add("07-manutencao", find(/Manutenção|menu-manutencao/i));
  let n = 20;
  for (const e of timeline.entries || []) {
    if (!/goto|click/i.test(String(e.action || ""))) continue;
    if (String(e.narration || "").trim()) continue;
    picks.push({ name: `${String(n).padStart(2, "0")}-nav-${String(e.label || e.action).replace(/\s+/g, "-").slice(0, 24)}`, t: e.start + 0.4 });
    n += 1;
  }
  const last = timeline.entries[timeline.entries.length - 1];
  if (last) picks.push({ name: "99-final", t: Math.max(0.5, last.end - 1.2) });

  for (const p of picks) {
    const dest = path.join(dir, `${p.name}.png`);
    try {
      await run("ffmpeg", ["-y", "-ss", String(p.t), "-i", finalMp4, "-frames:v", "1", dest]);
    } catch {
      /* ignore */
    }
  }
  log("QA", `frames → ${dir}`);
  return dir;
}

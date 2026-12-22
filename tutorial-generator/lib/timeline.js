import fs from "node:fs";
import path from "node:path";
import { config } from "../config/tutorial.config.js";

export function stepPauses(step) {
  return {
    prePauseMs: Math.max(0, Number(step?.prePauseMs) || 0),
    postPauseMs: Math.max(0, Number(step?.postPauseMs) || 0),
  };
}

/**
 * Timeline REAL a partir dos steps já resolvidos + áudios.
 * Timestamps absolutos em ms (startMs/endMs) desde 0.
 */
export function buildTimeline(items) {
  let cursorMs = 0;
  const entries = [];

  for (const it of items) {
    if (it.skipped) continue;

    const step = it.step || {};
    const { prePauseMs, postPauseMs } = stepPauses(step);
    const audioDurationMs = Math.max(0, Number(it.durationMs) || 0);
    const totalDurationMs = prePauseMs + audioDurationMs + postPauseMs;
    const startMs = cursorMs;
    const endMs = cursorMs + totalDurationMs;

    entries.push({
      index: it.stepIndex,
      label: it.label,
      action: step.action || null,
      selector: step.selector || null,
      narration: step.narration || "",
      audioFile: it.audioPath ? path.basename(it.audioPath) : null,
      audioIndex: it.audioIndex ?? null,
      audioDurationMs,
      prePauseMs,
      postPauseMs,
      totalDurationMs,
      startMs,
      endMs,
      start: Number((startMs / 1000).toFixed(3)),
      duration: Number((totalDurationMs / 1000).toFixed(3)),
      end: Number((endMs / 1000).toFixed(3)),
      skipped: false,
    });
    cursorMs = endMs;
  }

  return {
    totalMs: cursorMs,
    totalSec: Number((cursorMs / 1000).toFixed(3)),
    entries,
    skippedCount: items.filter((i) => i.skipped).length,
  };
}

/**
 * Recoloca fala no instante em que o destino pintou.
 * Se a navegação atrasou, vira silêncio — nunca voz no branco.
 */
export function alignTimelineToActual(timeline, actualByIndex = {}) {
  let cursor = 0;
  const entries = [];
  for (const e of timeline.entries || []) {
    const act = actualByIndex[e.index] || actualByIndex[String(e.index)];
    const destReady = Number(act?.startMs);
    const gap = Number.isFinite(destReady) ? Math.max(0, destReady - cursor) : 0;
    const prePauseMs = (Number(e.prePauseMs) || 0) + gap;
    const audioDurationMs = Number(e.audioDurationMs) || 0;
    const postPauseMs = Number(e.postPauseMs) || 0;
    const totalDurationMs = prePauseMs + audioDurationMs + postPauseMs;
    const startMs = cursor;
    const endMs = cursor + totalDurationMs;
    entries.push({
      ...e,
      prePauseMs,
      totalDurationMs,
      startMs,
      endMs,
      start: Number((startMs / 1000).toFixed(3)),
      duration: Number((totalDurationMs / 1000).toFixed(3)),
      end: Number((endMs / 1000).toFixed(3)),
      alignedGapMs: gap,
    });
    cursor = endMs;
  }
  return {
    ...timeline,
    entries,
    totalMs: cursor,
    totalSec: Number((cursor / 1000).toFixed(3)),
    aligned: true,
  };
}

export function saveTimeline(outDir, timeline, extra = {}) {
  const file = path.join(outDir, "timeline.json");
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        ttsProvider: config.tts.provider,
        ttsVoice: config.tts.voice,
        ...extra,
        ...timeline,
      },
      null,
      2
    )
  );
  return file;
}

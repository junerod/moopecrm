export type StatusDocumento =
  | "enviando"
  | "processando"
  | "lendo"
  | "analisando_imagens"
  | "organizando"
  | "indexando"
  | "parou"
  | "pronto"
  | "erro"
  | "ocr_necessario"
  | "ocr"
  | "vision_indisponivel";

export function statusDoDocumento(s: {
  status: string | null;
  last_index_status: string | null;
  last_indexed_at: string | null;
  chunks_count: number | null;
  source_metadata?: Record<string, unknown> | null;
  updated_at?: string | null;
  /** Relógio injetado no teste. Sem ele, vale o agora de verdade. */
  agoraMs?: number;
}): StatusDocumento {
  const extract =
    typeof s.source_metadata?.extract_status === "string"
      ? s.source_metadata.extract_status
      : "";
  if (extract === "ocr_processing") return "ocr";
  if (extract === "needs_ocr" || s.source_metadata?.error_code === "pdf_needs_ocr") {
    return "ocr_necessario";
  }
  if (extract === "vision_unavailable") return "vision_indisponivel";
  if (extract === "analyzing_visual") return "analisando_imagens";
  if (extract === "organizing") return "organizando";
  if (extract === "extracting") return "lendo";
  if (s.status === "failed" || s.last_index_status === "failed") return "erro";
  if (s.status === "building") return "processando";
  if (s.last_index_status === "success" && (s.chunks_count ?? 0) > 0) return "pronto";
  if ((s.chunks_count ?? 0) > 0 && s.last_index_status !== "partial") return "pronto";
  const indexando =
    (s.status === "ready" && !s.last_indexed_at) ||
    s.last_index_status === "partial" ||
    s.last_index_status == null;
  if (indexando && s.updated_at) {
    const idade = (s.agoraMs ?? Date.now()) - new Date(s.updated_at).getTime();
    if (idade > 15 * 60 * 1000) return "parou";
  }
  if (s.status === "ready" && !s.last_indexed_at) return "indexando";
  if (s.last_index_status === "partial") return "indexando";
  if ((s.chunks_count ?? 0) > 0) return "pronto";
  return "indexando";
}

export function percentualDaIndexacao(s: {
  source_metadata?: Record<string, unknown> | null;
}): number | null {
  const bruto = s.source_metadata?.processing;
  if (!bruto || typeof bruto !== "object") return null;
  const p = bruto as { done?: unknown; total?: unknown };
  const done = Number(p.done);
  const total = Number(p.total);
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

export function rotuloDoStatus(status: StatusDocumento, percentual?: number | null): string {
  if (status === "indexando" && percentual != null) return `Indexando ${percentual}%`;
  if (status === "parou" && percentual != null) return `Parou em ${percentual}%`;
  switch (status) {
    case "enviando":
      return "Enviando";
    case "processando":
      return "Lendo documento";
    case "lendo":
      return "Lendo documento";
    case "analisando_imagens":
      return "Analisando imagens";
    case "organizando":
      return "Organizando conhecimento";
    case "indexando":
      return "Indexando";
    case "parou":
      return "Não concluiu";
    case "pronto":
      return "Pronto";
    case "erro":
      return "Erro";
    case "ocr_necessario":
      return "OCR necessário";
    case "ocr":
      return "Processando OCR";
    case "vision_indisponivel":
      return "Análise visual indisponível";
  }
}

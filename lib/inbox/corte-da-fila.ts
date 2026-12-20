/**
 * A fila pode começar num dia civil.
 *
 * `organizations.settings.fila_desde` (`YYYY-MM-DD`) esconde, da fila e do
 * rodízio, a conversa que entrou antes da meia-noite desse dia no fuso de
 * Brasília. Não apaga: Todas e Fechadas continuam com o histórico. A data é a
 * da entrada (`conversations.created_at`), não a da última mensagem — quem
 * escreve de novo numa conversa antiga não volta para a fila.
 *
 * Ausente ou inválida = a fila mostra todo mundo. Um valor corrompido no jsonb
 * não pode esvaziar a operação.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Brasília não observa horário de verão. Meia-noite local = 03:00 UTC. */
const OFFSET_BRASILIA_MS = 3 * 60 * 60 * 1000;

export function lerDiaDaFila(settings: unknown): string | null {
  if (!settings || typeof settings !== "object") return null;
  const dia = (settings as { fila_desde?: unknown }).fila_desde;
  if (typeof dia !== "string") return null;
  const m = DIA.exec(dia);
  if (!m) return null;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const d = Number(m[3]);
  const prova = new Date(Date.UTC(ano, mes - 1, d));
  if (
    prova.getUTCFullYear() !== ano ||
    prova.getUTCMonth() !== mes - 1 ||
    prova.getUTCDate() !== d
  ) {
    return null;
  }
  return dia;
}

/** Instante UTC em que o dia civil começa em Brasília. */
export function inicioDoDiaNaFila(dia: string): string {
  const valido = lerDiaDaFila({ fila_desde: dia });
  if (!valido) throw new Error("dia da fila inválido");
  const [ano, mes, d] = valido.split("-").map(Number);
  return new Date(Date.UTC(ano!, mes! - 1, d!) + OFFSET_BRASILIA_MS).toISOString();
}

export function rotuloDoDiaDaFila(dia: string): string {
  const [ano, mes, d] = dia.split("-");
  return `${d}/${mes}/${ano}`;
}

/** true só quando a entrada é estritamente anterior ao corte. Data ilegível não esconde. */
export function entrouAntesDoCorte(createdAt: string, corteIso: string): boolean {
  const entrada = new Date(createdAt).getTime();
  const corte = new Date(corteIso).getTime();
  if (!Number.isFinite(entrada) || !Number.isFinite(corte)) return false;
  return entrada < corte;
}

export async function corteDaFila(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<{ dia: string | null; desde: string | null }> {
  const { data, error } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error || !data) return { dia: null, desde: null };
  const dia = lerDiaDaFila((data as { settings?: unknown }).settings);
  return { dia, desde: dia ? inicioDoDiaNaFila(dia) : null };
}

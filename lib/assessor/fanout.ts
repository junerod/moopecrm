export type DestinoResultado = {
  phone: string;
  ok: boolean;
  error?: string;
};

export type ChamadaAssessor = {
  ok: boolean;
  error?: string;
  results?: DestinoResultado[];
};

/** Quem o Assessor não entregou — mesmo se o primeiro destino saiu. */
export function telefonesQueFaltaram(
  sent: ChamadaAssessor,
  phones: string[],
): string[] {
  const falhou = new Set<string>();
  const vistos = new Set<string>();
  for (const r of sent.results || []) {
    const key = r.phone.replace(/\D/g, "").slice(-11);
    vistos.add(key);
    if (!r.ok) falhou.add(r.phone);
  }
  if (!sent.ok) {
    for (const p of phones) {
      const key = p.replace(/\D/g, "").slice(-11);
      if (!vistos.has(key)) falhou.add(p);
    }
  }
  if (!sent.ok && falhou.size === 0) {
    for (const p of phones) falhou.add(p);
  }
  return [...falhou];
}

export async function comRetry<T>(
  vezes: number,
  fn: () => Promise<T>,
): Promise<T> {
  let last: unknown;
  for (let i = 0; i < Math.max(1, vezes); i += 1) {
    try {
      return await fn();
    } catch (err) {
      last = err;
    }
  }
  throw last instanceof Error ? last : new Error("retry_failed");
}

import Link from "next/link";

import type { Acerto } from "@/lib/manual/buscar";
import { hrefDoCapitulo } from "@/lib/manual/porta";

export function ResultadosDaBusca({
  acertos,
  consulta,
  onEscolher,
}: {
  acertos: readonly Acerto[];
  consulta: string;
  /** No painel, escolhe o capítulo sem sair da tela. No índice, o link é a página. */
  onEscolher?: (id: string) => void;
}) {
  if (acertos.length === 0) {
    return (
      <p className="text-sm text-[var(--color-text-muted)]" role="status">
        Nada no manual com “{consulta.trim()}”. Tente Instagram, agenda, senha ou campanha.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--color-text-muted)]" role="status">
        {acertos.length} {acertos.length === 1 ? "trecho" : "trechos"} com “{consulta.trim()}”.
      </p>
      <ul className="space-y-2">
        {acertos.map((acerto) => {
          const miolo = (
            <>
              <span className="block text-sm font-semibold tracking-tight">{acerto.titulo}</span>
              <span className="mt-1 block text-sm leading-6 text-[var(--color-text-muted)]">{acerto.trecho}</span>
            </>
          );
          const classe =
            "block rounded-2xl bg-[var(--color-surface)] p-4 text-left ring-1 ring-[var(--color-border)] hover:shadow-[var(--shadow-sm)]";
          return (
            <li key={acerto.id}>
              {onEscolher ? (
                <button
                  type="button"
                  data-testid="manual-acerto"
                  className={classe}
                  onClick={() => onEscolher(acerto.id)}
                >
                  {miolo}
                </button>
              ) : (
                <Link href={hrefDoCapitulo(acerto.id)} data-testid="manual-acerto" className={classe}>
                  {miolo}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

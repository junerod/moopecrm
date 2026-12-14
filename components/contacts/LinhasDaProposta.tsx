"use client";

import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { textoDeCentavos, type ItemDeCatalogo } from "@/lib/catalogo/item";

export interface LinhaEscolhida {
  catalog_item_id: string;
  quantity: number;
  name: string;
  price_mode: ItemDeCatalogo["price_mode"];
  price_cents: number | null;
}

/**
 * Some quando o módulo está desligado. A proposta de texto continua igual.
 * O valor mostrado é o da linha agora; ao guardar, a proposta copia esse número.
 */
export function LinhasDaProposta({
  linhas,
  onChange,
  podeEditar,
}: {
  linhas: LinhaEscolhida[];
  onChange: (linhas: LinhaEscolhida[]) => void;
  podeEditar: boolean;
}) {
  const consulta = useQuery({
    queryKey: ["catalogo-itens-ficha"],
    queryFn: () =>
      apiClient.get<{ data: { ligado: boolean; itens: ItemDeCatalogo[] } }>("/api/v1/catalogo/itens"),
  });
  if (consulta.data?.data.ligado !== true) return null;
  const ativos = consulta.data.data.itens.filter((item) => item.active);

  function incluir(item: ItemDeCatalogo) {
    const ja = linhas.find((l) => l.catalog_item_id === item.id);
    if (ja) {
      onChange(
        linhas.map((l) => (l.catalog_item_id === item.id ? { ...l, quantity: l.quantity + 1 } : l)),
      );
      return;
    }
    onChange([
      ...linhas,
      {
        catalog_item_id: item.id,
        quantity: 1,
        name: item.name,
        price_mode: item.price_mode,
        price_cents: item.price_cents,
      },
    ]);
  }

  return (
    <div className="rounded-xl border border-[var(--color-border)] p-3" data-testid="linhas-da-proposta">
      <p className="text-sm font-medium">Itens do catálogo</p>
      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
        O valor é copiado na hora de guardar. Se o catálogo mudar depois, esta proposta não muda. Não calcula desconto.
      </p>
      {linhas.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm">
          {linhas.map((linha) => (
            <li key={linha.catalog_item_id} className="flex items-center justify-between gap-2">
              <span>
                {linha.quantity}× {linha.name} —{" "}
                {linha.price_mode === "sob_consulta" || linha.price_cents == null
                  ? "sob consulta"
                  : `R$ ${textoDeCentavos(linha.price_cents)}`}
              </span>
              {podeEditar ? (
                <button
                  type="button"
                  className="text-xs underline"
                  onClick={() => onChange(linhas.filter((l) => l.catalog_item_id !== linha.catalog_item_id))}
                >
                  Tirar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {podeEditar && ativos.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {ativos.map((item) => (
            <Button key={item.id} type="button" size="sm" variant="outline" onClick={() => incluir(item)}>
              {item.name}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

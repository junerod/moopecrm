"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { SnapshotDaHome } from "@/lib/home/tipos";
import type { PeriodoDoGestor } from "@/lib/supervisao/periodo";

export function useHomeSnapshot(
  periodo: PeriodoDoGestor,
  intervalo?: { de: string; ate: string } | null,
) {
  const busca = new URLSearchParams({ periodo });
  if (periodo === "intervalo" && intervalo) {
    busca.set("de", intervalo.de);
    busca.set("ate", intervalo.ate);
  }
  const pronto = periodo !== "intervalo" || Boolean(intervalo?.de && intervalo?.ate);
  return useQuery({
    queryKey: ["home", "snapshot", periodo, intervalo?.de ?? "", intervalo?.ate ?? ""],
    queryFn: () =>
      apiClient
        .get<{ data: SnapshotDaHome }>(`/api/v1/home/snapshot?${busca.toString()}`)
        .then((r) => r.data),
    enabled: pronto,
    staleTime: 15_000,
  });
}

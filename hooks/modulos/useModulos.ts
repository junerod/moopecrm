"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";

export interface EstadoDosModulos {
  data: { catalogo: boolean; diagnostico: boolean; cobranca: boolean };
}

export function useModulos() {
  return useQuery({
    queryKey: ["modulos"],
    queryFn: () => apiClient.get<EstadoDosModulos>("/api/v1/settings/modulos"),
    staleTime: 15_000,
  });
}

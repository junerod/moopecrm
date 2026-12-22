"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";

export interface AssentosDaEmpresa {
  limite: number;
  usados: number;
  assistentes_habilitados: boolean;
  responsavel_user_id: string | null;
}

export function useAssentosDaEmpresa() {
  return useQuery({
    queryKey: ["team", "assentos"],
    queryFn: () => apiClient.get<{ data: AssentosDaEmpresa }>("/api/v1/team/assentos"),
    staleTime: 15_000,
  });
}

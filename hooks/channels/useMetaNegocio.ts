"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";

export interface ContaNoPainel {
  id: string;
  nome: string;
  moeda: string;
  status: string;
  gasto: number | null;
}

export interface CampanhaNoPainel {
  id: string;
  nome: string;
  conta: string;
  moeda: string;
  status: string;
  verba: number | null;
  impressoes: number | null;
  cliques: number | null;
  alcance: number | null;
}

export interface PainelDoNegocio {
  data: {
    situacao: "sem_conexao" | "pronto" | "token_expirado" | "sem_permissao" | "rede";
    nome: string | null;
    retorno: string;
    detalhe?: string | null;
    contas: ContaNoPainel[];
    campanhas: CampanhaNoPainel[];
  };
}

export function useMetaNegocio(ligado: boolean) {
  return useQuery({
    queryKey: ["meta-business"],
    enabled: ligado,
    queryFn: () => apiClient.get<PainelDoNegocio>("/api/v1/channels/meta-business", { timeoutMs: 25_000 }),
  });
}

export function useDesligarMetaNegocio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete<{ data: { situacao: string } }>("/api/v1/channels/meta-business"),
    onError: showApiError,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["meta-business"] });
    },
  });
}

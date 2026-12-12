"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";

export interface PostDaPresenca {
  id: string;
  legenda: string;
  tipo: string;
  quando: string | null;
  link: string | null;
  curtidas: number;
  comentarios: number;
  conversas: number;
}

export interface PresencaLida {
  data: {
    situacao: "pronto" | "sem_conta" | "sem_permissao" | "token_expirado" | "rede";
    detalhe: string | null;
    nome: string | null;
    posts: PostDaPresenca[];
  };
}

export interface TrabalhoGuardado {
  id: string;
  kind: "rascunho" | "concorrente";
  status: "aberto" | "aprovado" | "publicado" | "recusado" | "falhou";
  titulo: string;
  corpo: string;
  created_at: string;
}

export function usePresenca() {
  return useQuery({
    queryKey: ["presenca-instagram"],
    queryFn: () => apiClient.get<PresencaLida>("/api/v1/channels/direct/presenca", { timeoutMs: 20_000 }),
  });
}

export function useTrabalhos() {
  return useQuery({
    queryKey: ["trabalhos-instagram"],
    queryFn: () =>
      apiClient.get<{ data: { itens: TrabalhoGuardado[] } }>("/api/v1/channels/direct/trabalhos"),
  });
}

export function useCriarTrabalho() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: "rascunho" | "concorrente"; corpo?: string; material?: string; colado?: string }) =>
      apiClient.post<{ data: { id: string } }>("/api/v1/channels/direct/trabalhos", input),
    onError: showApiError,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trabalhos-instagram"] });
    },
  });
}

export function useDecidirTrabalho() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; acao: "aprovar" | "recusar" | "publicar"; imagem_url?: string }) =>
      apiClient.post<{ data: { id: string } }>(`/api/v1/channels/direct/trabalhos/${input.id}`, {
        acao: input.acao,
        imagem_url: input.imagem_url,
      }),
    onError: showApiError,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trabalhos-instagram"] });
    },
  });
}

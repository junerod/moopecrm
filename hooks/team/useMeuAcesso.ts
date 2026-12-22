"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { RetratoDeAcesso } from "@/lib/auth/acesso";

export function useMeuAcesso() {
  return useQuery({
    queryKey: ["team", "acesso", "meu"],
    queryFn: () => apiClient.get<{ data: RetratoDeAcesso }>("/api/v1/team/acesso"),
    staleTime: 30_000,
  });
}

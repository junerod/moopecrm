"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { Concessao } from "@/lib/auth/concessoes";

export function useMinhasConcessoes() {
  return useQuery({
    queryKey: ["team", "concessoes", "minhas"],
    queryFn: () =>
      apiClient.get<{ data: { capabilities: Concessao[] } }>("/api/v1/team/concessoes"),
    staleTime: 60_000,
  });
}

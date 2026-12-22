"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

export interface ConvitePendente {
  id: string;
  email: string;
  role: string;
  preset: string;
  full_name: string | null;
  phone: string | null;
  job_title: string | null;
  expires_at: string;
  created_at: string;
}

export function useConvitesPendentes(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["team", "convites"],
    queryFn: async () => apiClient.get<{ data: ConvitePendente[] }>("/api/v1/team/convites"),
    staleTime: 15_000,
    enabled: opts?.enabled ?? true,
  });
}

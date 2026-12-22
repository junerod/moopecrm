"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TenantOrganization {
  id: string;
  slug: string;
  display_name: string;
  legal_name: string | null;
  cnpj: string | null;
  // 'onboarding' não existe na check constraint do banco — é estado derivado
  // (active + onboarded_at null), nunca vem numa linha real.
  status: "active" | "suspended" | "redacted";
  onboarded_at: string | null;
  suspended_at: string | null;
  created_at: string;
  settings: Record<string, unknown> | null;
  seat_limit?: number;
  assistant_limit?: number;
  bot_limit?: number;
  assistentes_habilitados?: boolean;
}

export interface TenantCounts {
  user_count: number;
  conversations_count: number;
  messages_count: number;
  leads_count: number;
  lgpd_requests_pending: number;
  ai_invocations_do_mes: number;
  whatsapp_sessions_count: number;
  whatsapp_sessions_working: number;
  subusuarios_usados?: number | null;
  assistentes_usados?: number | null;
  bots_usados?: number | null;
}

export interface TenantDetailResponse {
  data: {
    organization: TenantOrganization;
    counts: TenantCounts;
  };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTenantDetail(id: string) {
  return useQuery({
    queryKey: ["admin", "tenant", id] as const,
    queryFn: () =>
      apiClient.get<TenantDetailResponse>(`/api/v1/admin/tenants/${id}`),
    staleTime: 60_000,
    enabled: !!id,
  });
}

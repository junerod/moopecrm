"use client";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";

interface ResumeArgs {
  conversation_id: string;
}

/** O que a pessoa fez, devolvido junto com o controle — nunca só o controle. */
export interface ContinuidadeDaRetomada {
  houve_atendimento_humano: boolean;
  resumo: string;
  decisoes: number;
  notas: number;
}

interface ResumeResponse {
  data: { reactivated: boolean; continuidade: ContinuidadeDaRetomada };
}

/**
 * Devolve a conversa ao atendimento automático.
 *
 * A rota existia desde a IA-06 e NENHUMA tela a chamava — passagem para humano
 * sem caminho de volta na interface. Enquanto isso, ela também não devolvia de
 * verdade (ver `lib/escalacao/retomada.ts`). O botão e o conserto andam juntos
 * de propósito: um botão sobre a rota antiga seria uma porta para uma sala vazia.
 */
export function useResumeAiAttendance() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (args: ResumeArgs) =>
      apiClient.post<ResumeResponse>(
        `/api/v1/conversations/${args.conversation_id}/reactivate-bot`,
        {},
      ),
    onMutate: async (args) => {
      // O cabeçalho lê a LISTA, não o detalhe. Sem este patch, "Devolver ao
      // automático" gravava no banco e a tela seguia em "Automático pausado"
      // até o refetch — o caso da conversa 741e1f0d em 20/12/2026.
      await qc.cancelQueries({ queryKey: ["conversations"] });
      qc.setQueriesData({ queryKey: ["conversations"] }, (old) => {
        if (!old || typeof old !== "object" || !("pages" in old)) return old;
        const data = old as InfiniteData<{ data: Array<{ id: string; bot_silenced_until?: string | null }> }>;
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            data: page.data.map((c) =>
              c.id === args.conversation_id ? { ...c, bot_silenced_until: null } : c,
            ),
          })),
        };
      });
      qc.setQueryData(["conversation", args.conversation_id], (old: unknown) =>
        old && typeof old === "object"
          ? { ...(old as Record<string, unknown>), bot_silenced_until: null }
          : old,
      );
    },
    onError: (err) => showApiError(err),
    onSuccess: (_data, args) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["conversation", args.conversation_id] });
    },
  });
}

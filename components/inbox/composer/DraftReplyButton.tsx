"use client";
import { Button } from "@/components/ui/button";
import { Sparkle } from "@/lib/ui/icons";
import { useDraftReply } from "@/hooks/inbox/useDraftReply";

interface Props {
  conversationId: string;
  onDraft: (text: string) => void;
  disabled?: boolean;
}

/** Onda 5.1: botão "Sugerir resposta" — gera rascunho via agente publicado, sem enviar. */
export function DraftReplyButton({ conversationId, onDraft, disabled }: Props) {
  const mutation = useDraftReply();

  return (
    <Button
      type="button"
      variant="ghost"
      className="h-9 shrink-0 gap-1 px-2 text-[11px] font-medium text-[#0b1f3a]"
      aria-label="Sugerir resposta"
      title="Escreve uma sugestão neste campo. Você revisa e só então envia. Nada sai sozinho."
      aria-busy={mutation.isPending}
      disabled={disabled || mutation.isPending}
      onClick={() => {
        mutation.mutate(conversationId, {
          onSuccess: (res) => onDraft(res.data.draft),
        });
      }}
    >
      <Sparkle size={16} weight={mutation.isPending ? "duotone" : "regular"} aria-hidden />
      <span>{mutation.isPending ? "Escrevendo…" : "Sugerir"}</span>
    </Button>
  );
}

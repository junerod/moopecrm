"use client";

import { useState } from "react";

import { apiClient } from "@/lib/api/client";
import type { Message } from "@/lib/types/messaging";
import {
  MARCADOR_NAO_LIDA,
  pedidoDeTranscricao,
} from "@/lib/messaging/media/transcricao-atendente";

/**
 * Link embaixo do áudio recebido, no estilo do WhatsApp. O texto fica aqui.
 * Não é enviado a quem mandou o áudio.
 */
export function TranscricaoDoAudio({ message }: { message: Message }) {
  const [texto, setTexto] = useState(message.media_derived_text ?? "");
  const [status, setStatus] = useState(message.media_derived_status ?? null);
  const [pendente, setPendente] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const pedido = pedidoDeTranscricao({
    direction: message.direction,
    type: message.type,
    media_storage_path: message.media_storage_path,
    media_derived_status: status,
    media_derived_text: texto,
    revoked_at: message.revoked_at,
  });
  if (pedido === "recusar") return null;

  const visivel = texto.trim() && texto.trim() !== MARCADOR_NAO_LIDA ? texto.trim() : "";

  return (
    <div className="mt-1 space-y-1" data-testid="transcricao-do-audio">
      {visivel ? (
        <p className="whitespace-pre-wrap text-xs leading-snug opacity-80">{visivel}</p>
      ) : (
        <button
          type="button"
          className="text-xs underline opacity-80 disabled:no-underline"
          disabled={pendente}
          onClick={async () => {
            setPendente(true);
            setErro(null);
            try {
              const r = await apiClient.post<{ data: { texto?: string } }>(
                `/api/v1/messages/${message.id}/transcrever`,
                {},
                { timeoutMs: 60_000 },
              );
              const saida = r.data.texto?.trim() ?? "";
              if (!saida) {
                setErro("A transcrição voltou vazia.");
                return;
              }
              setTexto(saida);
              setStatus("ready");
            } catch {
              setErro("Não deu para transcrever agora.");
            } finally {
              setPendente(false);
            }
          }}
        >
          {pendente ? "Transcrevendo…" : "Transcrever"}
        </button>
      )}
      {erro ? <p className="text-xs text-destructive">{erro}</p> : null}
    </div>
  );
}

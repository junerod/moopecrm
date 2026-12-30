/**
 * Armazenamento em memória de mídias geradas pela IA (áudio TTS, foto oficial
 * de item do catálogo e tabela visual PNG) para envio outbound no WhatsApp.
 *
 * Zero arquivo temporário no disco da VPS: o Buffer sobe direto para o bucket
 * privado `whatsapp-media` em `{orgId}/{conversationId}/ai-{uuid}.{ext}`:
 *  - respeita `isMediaPathOwnedBy` (validação do `sendMessageHandler`);
 *  - gera signed URL curta (600s) para o canal baixar (nunca base64);
 *  - é servido same-origin na Inbox (`servirBytesDaMidia`);
 *  - entra automaticamente na fila de remoção LGPD (`fn_lgpd_cascade_redact_contact`).
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { extFromMime } from "@/lib/messaging/media/types";

export interface StoredOutboundMedia {
  storagePath: string;
  mime: string;
  sizeBytes: number;
}

export async function armazenarMidiaDeSaidaDaIa(
  admin: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string;
    buffer: Buffer;
    mime: string;
    prefixo?: "voz" | "catalogo" | "tabela";
  },
): Promise<StoredOutboundMedia> {
  const ext = extFromMime(input.mime);
  const tag = input.prefixo ?? "ia";
  const storagePath = `${input.organizationId}/${input.conversationId}/ai-${tag}-${randomUUID()}.${ext}`;

  const { error } = await admin.storage
    .from("whatsapp-media")
    .upload(storagePath, input.buffer, {
      contentType: input.mime,
      upsert: false,
    });

  if (error) {
    throw new Error(`outbound_media_upload_failed: ${error.message}`);
  }

  return {
    storagePath,
    mime: input.mime,
    sizeBytes: input.buffer.byteLength,
  };
}

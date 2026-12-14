"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";

interface Documento {
  id: string;
  title: string;
  mime: string;
  byte_size: number;
  created_at: string;
}

/**
 * Qualquer arquivo do cliente. O byte fica no repositório da instalação.
 */
export function DocumentosDoCliente({
  contactId,
  podeEditar,
}: {
  contactId: string;
  podeEditar: boolean;
}) {
  const [itens, setItens] = useState<Documento[]>([]);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void apiClient
      .get<{ data: { itens: Documento[] } }>(`/api/v1/contacts/${contactId}/documentos`)
      .then((res) => {
        if (vivo) setItens(res.data.itens);
      })
      .catch(() => {
        if (vivo) setItens([]);
      });
    return () => {
      vivo = false;
    };
  }, [contactId]);

  async function enviar(arquivo: File) {
    const body = new FormData();
    body.set("arquivo", arquivo);
    setEnviando(true);
    try {
      const res = await fetch(`/api/v1/contacts/${contactId}/documentos`, { method: "POST", body });
      if (!res.ok) {
        toast.error("Não deu para guardar o arquivo.");
        return;
      }
      const json = (await res.json()) as { data: { item: Documento } };
      setItens((atual) => [json.data.item, ...atual]);
      toast.success("Documento na ficha.");
    } catch (err) {
      showApiError(err);
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(id: string) {
    const res = await fetch(`/api/v1/contacts/${contactId}/documentos/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Não deu para apagar.");
      return;
    }
    setItens((atual) => atual.filter((item) => item.id !== id));
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold">Documentos</h3>
        <p className="text-sm text-[var(--color-text-muted)]">
          Contrato, identidade, planilha. Fica no repositório da instalação, não no disco do servidor.
        </p>
      </div>
      {podeEditar ? (
        <label className="grid gap-1 text-sm">
          Anexar arquivo
          <input
            type="file"
            disabled={enviando}
            className="text-sm"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.value = "";
              if (arquivo) void enviar(arquivo);
            }}
          />
        </label>
      ) : null}
      <ul className="space-y-2">
        {itens.length === 0 ? (
          <li className="text-sm text-[var(--color-text-muted)]">Nenhum documento ainda.</li>
        ) : (
          itens.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <a className="underline" href={`/api/v1/contacts/${contactId}/documentos/${item.id}`}>
                {item.title}
              </a>
              {podeEditar ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => void apagar(item.id)}>
                  Apagar
                </Button>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

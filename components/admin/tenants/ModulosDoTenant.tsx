"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { MODULOS_DE_ACESSO, ROTULO_DO_MODULO, type ModuloDeAcesso } from "@/lib/auth/acesso";

export function ModulosDoTenant({ organizationId }: { organizationId: string }) {
  const [modulos, setModulos] = useState<Record<ModuloDeAcesso, boolean> | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void apiClient
      .get<{ data: { modulos: Record<ModuloDeAcesso, boolean> } }>(`/api/v1/admin/tenants/${organizationId}/modulos`)
      .then((res) => setModulos(res.data.modulos))
      .catch((err) => showApiError(err));
  }, [organizationId]);

  async function salvar() {
    if (!modulos) return;
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/admin/tenants/${organizationId}/modulos`, { modulos });
      toast.success("Módulos da empresa atualizados.");
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border/80 bg-card p-6">
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Módulos desta empresa
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Desligado, o módulo some para todo mundo da empresa, inclusive o responsável. O admin da empresa só reparte o que estiver ligado.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {MODULOS_DE_ACESSO.map((chave) => (
          <label key={chave} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={modulos?.[chave] !== false}
              onChange={(e) =>
                setModulos((atual) =>
                  atual ? { ...atual, [chave]: e.target.checked } : atual,
                )
              }
            />
            <span>
              <span className="font-medium">{ROTULO_DO_MODULO[chave].titulo}</span>
              <span className="mt-0.5 block text-muted-foreground">{ROTULO_DO_MODULO[chave].detalhe}</span>
            </span>
          </label>
        ))}
      </div>
      <Button className="mt-4" type="button" onClick={() => void salvar()} disabled={pending || !modulos}>
        {pending ? "Salvando…" : "Salvar módulos"}
      </Button>
    </section>
  );
}

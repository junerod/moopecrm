"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";

interface Props {
  organizationId: string;
  limite: number;
  usados: number;
  assistentes: boolean;
}

export function AssentosDoTenant({ organizationId, limite, usados, assistentes }: Props) {
  const queryClient = useQueryClient();
  const [seat, setSeat] = useState(String(limite));
  const [ligados, setLigados] = useState(assistentes);
  const [pending, setPending] = useState(false);

  async function salvar() {
    const seat_limit = Number(seat);
    if (!Number.isInteger(seat_limit) || seat_limit < 0 || seat_limit > 10000) {
      toast.error("Informe um número de subusuários entre 0 e 10000.");
      return;
    }
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/admin/tenants/${organizationId}/assentos`, {
        seat_limit,
        assistentes_habilitados: ligados,
      });
      toast.success("Assentos atualizados.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "tenant", organizationId] });
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border/80 bg-card p-6">
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Subusuários
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        O responsável não conta. Esta empresa usa {usados} de {limite}. Empresa nova nasce com 5.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="seat_limit">Liberados</Label>
          <Input
            id="seat_limit"
            inputMode="numeric"
            value={seat}
            onChange={(e) => setSeat(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={ligados}
            onChange={(e) => setLigados(e.target.checked)}
          />
          Pode criar assistentes e bots
        </label>
      </div>
      <Button className="mt-4" type="button" onClick={() => void salvar()} disabled={pending}>
        {pending ? "Salvando…" : "Salvar assentos"}
      </Button>
    </section>
  );
}

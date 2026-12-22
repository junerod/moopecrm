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
  assistantLimit?: number;
  botLimit?: number;
  assistentesUsados?: number;
  botsUsados?: number;
}

export function AssentosDoTenant({
  organizationId,
  limite,
  usados,
  assistentes,
  assistantLimit = 5,
  botLimit = 5,
  assistentesUsados = 0,
  botsUsados = 0,
}: Props) {
  const queryClient = useQueryClient();
  const [seat, setSeat] = useState(String(limite));
  const [assistentesTeto, setAssistentesTeto] = useState(String(assistantLimit));
  const [botsTeto, setBotsTeto] = useState(String(botLimit));
  const [pending, setPending] = useState(false);

  async function salvar() {
    const seat_limit = Number(seat);
    const assistant_limit = Number(assistentesTeto);
    const bot_limit = Number(botsTeto);
    if (![seat_limit, assistant_limit, bot_limit].every((n) => Number.isInteger(n) && n >= 0 && n <= 10000)) {
      toast.error("Informe números entre 0 e 10000.");
      return;
    }
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/admin/tenants/${organizationId}/assentos`, {
        seat_limit,
        assistant_limit,
        bot_limit,
        assistentes_habilitados: assistant_limit > 0 || bot_limit > 0 || assistentes,
      });
      toast.success("Cotas atualizadas.");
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
        Cotas desta empresa
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Cliente novo nasce com 5 de cada. O responsável não ocupa vaga de atendente.
        Atendentes {usados} de {limite}. Assistentes {assistentesUsados} de {assistantLimit}. Bots {botsUsados} de {botLimit}.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="seat_limit">Atendentes</Label>
          <Input id="seat_limit" inputMode="numeric" value={seat} onChange={(e) => setSeat(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="assistant_limit">Assistentes</Label>
          <Input id="assistant_limit" inputMode="numeric" value={assistentesTeto} onChange={(e) => setAssistentesTeto(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bot_limit">Bots</Label>
          <Input id="bot_limit" inputMode="numeric" value={botsTeto} onChange={(e) => setBotsTeto(e.target.value.replace(/\D/g, ""))} />
        </div>
      </div>
      <Button className="mt-4" type="button" onClick={() => void salvar()} disabled={pending}>
        {pending ? "Salvando…" : "Salvar cotas"}
      </Button>
    </section>
  );
}

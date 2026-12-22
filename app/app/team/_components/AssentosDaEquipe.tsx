"use client";

import { useAssentosDaEmpresa } from "@/hooks/team/useAssentosDaEmpresa";

export function AssentosDaEquipe() {
  const { data, isError, isLoading } = useAssentosDaEmpresa();
  const retrato = data?.data;

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Contando as vagas de subusuário…</p>;
  }
  if (isError || !retrato) {
    return (
      <p className="text-sm text-destructive">
        Não consegui contar as vagas. O convite fica fechado até a conta voltar.
      </p>
    );
  }

  const cheio = retrato.usados >= retrato.limite;
  const livres = Math.max(0, retrato.limite - retrato.usados);
  return (
    <section className="rounded-2xl border border-border/80 bg-card px-5 py-4">
      <p className="text-sm font-medium">
        {retrato.usados} de {retrato.limite} subusuários
        {cheio ? " — sem vaga" : ` — ${livres} ${livres === 1 ? "vaga livre" : "vagas livres"}`}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        O responsável da empresa não ocupa vaga. Cada pessoa convidada para a equipe é um
        subusuário e ocupa uma. Sem vaga, o convite não sai.
        {retrato.assistentes_habilitados
          ? ""
          : " Assistentes e bots estão desligados nesta empresa."}
      </p>
    </section>
  );
}

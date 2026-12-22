"use client";

import { useAssentosDaEmpresa } from "@/hooks/team/useAssentosDaEmpresa";

export function AssentosDaEquipe() {
  const { data } = useAssentosDaEmpresa();
  const retrato = data?.data;
  if (!retrato) return null;
  const cheio = retrato.usados >= retrato.limite;
  return (
    <p className={cheio ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
      {retrato.usados} de {retrato.limite} subusuários. O responsável não conta.
      {cheio
        ? " Para liberar mais, quem administra a instalação altera a ficha deste tenant."
        : ""}
      {retrato.assistentes_habilitados
        ? ""
        : " Assistentes e bots estão desligados nesta empresa."}
    </p>
  );
}

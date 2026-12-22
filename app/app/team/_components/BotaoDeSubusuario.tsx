"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useAssentosDaEmpresa } from "@/hooks/team/useAssentosDaEmpresa";

export function BotaoDeSubusuario() {
  const { data, isError, isLoading } = useAssentosDaEmpresa();
  const retrato = data?.data;
  const cheio = !retrato || isError || isLoading || retrato.usados >= retrato.limite;

  if (cheio) {
    return (
      <Button type="button" className="shrink-0" disabled>
        Sem vaga para subusuário
      </Button>
    );
  }
  return (
    <Button asChild className="shrink-0">
      <Link href="/app/team/invite">Adicionar subusuário</Link>
    </Button>
  );
}

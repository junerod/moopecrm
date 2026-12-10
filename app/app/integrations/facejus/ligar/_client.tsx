"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function unwrap<T>(json: unknown): T {
  const r = json as { data?: T; error?: { message?: string } };
  if (r.error?.message) throw new Error(r.error.message);
  return r.data as T;
}

export function LigarEscritorio({
  volta,
  escritorio,
  state,
}: {
  volta: string;
  escritorio: string;
  state: string;
}) {
  const [pendente, setPendente] = useState(false);
  const [erro, setErro] = useState("");
  const consulta = useQuery({
    queryKey: ["ligar-escritorio", volta, escritorio, state],
    queryFn: async () => {
      const params = new URLSearchParams({ volta, escritorio, state });
      const res = await fetch(`/api/v1/integrations/facejus/parear?${params}`);
      return unwrap<{ empresa: string; destino: string }>(await res.json());
    },
  });

  const ligar = async () => {
    setPendente(true);
    setErro("");
    try {
      const res = await fetch("/api/v1/integrations/facejus/parear", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ volta, escritorio, state }),
      });
      const data = unwrap<{ destino: string }>(await res.json());
      if (!data.destino) throw new Error("O CRM não devolveu a volta ao escritório.");
      window.location.assign(data.destino);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não ligou.");
      setPendente(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8">
      <Card data-testid="ligar-escritorio">
        <CardHeader>
          <CardTitle>Ligar o FaceJus</CardTitle>
          <CardDescription>
            {consulta.data
              ? `${consulta.data.empresa} vai ligar ao FaceJus, o escritório e a advocacia. Clientes, processos e funis passam a andar juntos.`
              : "Confirme a empresa em que você entrou. FaceJus é o escritório e a advocacia. MOOPE é a gestão de frotas."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {consulta.isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
          {consulta.isError ? (
            <p className="text-sm text-amber-950">
              {consulta.error instanceof Error
                ? consulta.error.message
                : "Abra esta tela pelo botão do escritório."}
            </p>
          ) : null}
          {consulta.data ? (
            <p className="text-sm leading-relaxed">
              Depois de ligar, você volta para{" "}
              <span className="font-medium">{consulta.data.destino}</span>. As chaves ficam nos
              dois sistemas. Ninguém precisa copiar.
            </p>
          ) : null}
          {erro ? <p className="text-sm text-amber-950">{erro}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" disabled={pendente || !consulta.data} onClick={() => void ligar()}>
              {pendente ? "Ligando…" : "Ligar"}
            </Button>
            <Button asChild variant="outline" className="h-11">
              <Link href="/app/integrations/facejus">Voltar</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

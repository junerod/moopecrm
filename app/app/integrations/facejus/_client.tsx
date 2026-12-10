"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";
import { copyToClipboard } from "@/lib/clipboard";
import { portaDaConexao } from "@/lib/moope/porta-do-escritorio";

import { DesfazerLigacao } from "../desfazer-ligacao";
import { GuiaDoEscritorio } from "./guia";

interface Conexao {
  id: string;
  kind: string;
  partner_webhook_url: string | null;
  inbound_key_prefix: string;
  status: "active" | "disabled";
  public_url: string;
  inbound_key?: string;
  outbound_secret?: string;
}

function unwrap<T>(json: unknown): T {
  const r = json as { data?: T; error?: { message?: string } };
  if (r.error?.message) throw new Error(r.error.message);
  return r.data as T;
}

export function FacejusConnectionClient() {
  const qc = useQueryClient();
  const [webhookEdit, setWebhook] = useState<string | null>(null);
  const [segredos, setSegredos] = useState<{ inbound?: string; outbound?: string } | null>(null);
  const [pendente, setPendente] = useState(false);
  const [aba, setAba] = useState("conexao");

  const consulta = useQuery({
    queryKey: ["moope-connection"],
    queryFn: async () => {
      const res = await fetch("/api/v1/integrations/moope");
      const json = await res.json();
      return unwrap<Conexao | null>(json);
    },
  });
  const conexao = consulta.data ?? null;
  const porta = portaDaConexao(conexao?.kind);
  const webhook = webhookEdit ?? conexao?.partner_webhook_url ?? "";

  const gravarSegredos = (data: Conexao) => {
    if (!data.inbound_key && !data.outbound_secret) return;
    setSegredos({
      inbound: data.inbound_key ?? segredos?.inbound,
      outbound: data.outbound_secret ?? segredos?.outbound,
    });
  };

  const criar = async () => {
    setPendente(true);
    try {
      const res = await fetch("/api/v1/integrations/moope", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "juridico",
          partner_webhook_url: webhook.trim() || undefined,
        }),
      });
      const data = unwrap<Conexao>(await res.json());
      qc.setQueryData(["moope-connection"], data);
      setWebhook(null);
      gravarSegredos(data);
      toast.success("Conexão do escritório criada. Salve a chave e o segredo agora.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não criou a conexão.");
    } finally {
      setPendente(false);
    }
  };

  const salvar = async (extra: Record<string, unknown> = {}) => {
    setPendente(true);
    try {
      const res = await fetch("/api/v1/integrations/moope", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: "juridico",
          partner_webhook_url: webhook.trim() || "",
          ...extra,
        }),
      });
      const data = unwrap<Conexao>(await res.json());
      qc.setQueryData(["moope-connection"], data);
      setWebhook(null);
      if (data.inbound_key || data.outbound_secret) {
        gravarSegredos(data);
        toast.success("Segredo novo gerado. Salve agora — não aparece de novo.");
      } else {
        toast.success("Conexão atualizada.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setPendente(false);
    }
  };

  if (consulta.isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  }

  if (porta === "locadora") {
    return (
      <Card data-testid="facejus-ocupado-pela-locadora">
        <CardHeader>
          <CardTitle>Esta empresa já está ligada como locadora</CardTitle>
          <CardDescription>
            Cada empresa tem uma conexão. A desta é a frota: cadastro, oferta e boleto.
            Trocar para escritório apagaria esse endereço. O escritório usa outra empresa.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/app/integrations/moope">Abrir Integração MOOPE</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const ligada = conexao?.status === "active";

  return (
    <Tabs value={aba} onValueChange={setAba} className="space-y-4">
      <TabsList>
        <TabsTrigger value="conexao">Conexão</TabsTrigger>
        <TabsTrigger value="viaja" data-testid="aba-o-que-viaja">
          O que viaja
        </TabsTrigger>
      </TabsList>
      <TabsContent value="conexao" className="space-y-4">
        {segredos?.inbound || segredos?.outbound ? (
          <Card className="border-amber-500/40">
            <CardHeader>
              <CardTitle>Mostre isto uma vez</CardTitle>
              <CardDescription>
                Cole no escritório, em Configurações › Integrações, no bloco de leitura do CRM.
                A chave de entrada começa com mop_. O segredo só confere o que o CRM manda de volta.
                O token que começa com dsk_ nasce em Tokens de API, não aqui.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {segredos.inbound ? <Segredo rotulo="Chave de entrada" valor={segredos.inbound} /> : null}
              {segredos.outbound ? <Segredo rotulo="Segredo de saída" valor={segredos.outbound} /> : null}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{porta === "escritorio" ? (ligada ? "Escritório ligado" : "Escritório desligado") : "Ainda sem conexão"}</CardTitle>
            <CardDescription>
              {porta === "escritorio"
                ? `A chave atual começa com ${conexao?.inbound_key_prefix}. O texto completo não fica guardado.`
                : "Criar gera a chave e o segredo. Eles aparecem uma vez."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {conexao?.public_url ? (
              <p className="text-sm text-muted-foreground">
                URL do CRM para colar no escritório:{" "}
                <code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                  {conexao.public_url}
                </code>
              </p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="webhook-facejus">URL do aviso de volta</Label>
              <Input
                id="webhook-facejus"
                placeholder="https://…/api/crm/moope/webhook/…"
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                No escritório, a mesma tela mostra o caminho que começa com /api/crm/moope/webhook/.
                Cole a URL pública inteira. Sem ela, o CRM não avisa conversa aberta, coluna mudada
                nem telefone descoberto. O cliente e o processo continuam chegando pela chave.
              </p>
            </div>
            <ol className="list-decimal space-y-1 pl-4 text-sm leading-relaxed text-muted-foreground">
              <li>Crie a conexão e copie a chave e o segredo.</li>
              <li>
                Em{" "}
                <Link href="/app/settings/api-tokens" className="underline">
                  Tokens de API
                </Link>
                , crie um token que começa com dsk_. Para o escritório arrastar card, o token precisa da permissão de mexer.
              </li>
              <li>No escritório, Configurações › Integrações, cole a URL, o token, a chave e o segredo.</li>
              <li>
                O mapa do que entra, do que volta e do que a inteligência vê está na outra aba e na{" "}
                <Link href={CAMINHO_DO_ESCRITORIO} className="underline">
                  página pública
                </Link>
                .
              </li>
            </ol>
            <div className="flex flex-wrap gap-2">
              {porta === "escritorio" ? (
                <>
                  <Button disabled={pendente} onClick={() => void salvar()}>
                    Salvar
                  </Button>
                  <Button variant="outline" disabled={pendente} onClick={() => void salvar({ rotate_inbound: true })}>
                    Nova chave de entrada
                  </Button>
                  <Button variant="outline" disabled={pendente} onClick={() => void salvar({ rotate_outbound: true })}>
                    Novo segredo de saída
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={pendente}
                    onClick={() => void salvar({ status: ligada ? "disabled" : "active" })}
                  >
                    {ligada ? "Desligar" : "Ligar"}
                  </Button>
                </>
              ) : (
                <Button disabled={pendente} onClick={() => void criar()}>
                  Criar conexão do escritório
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        {porta === "escritorio" ? <DesfazerLigacao /> : null}
      </TabsContent>
      <TabsContent value="viaja">
        <GuiaDoEscritorio />
      </TabsContent>
    </Tabs>
  );
}

function Segredo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="space-y-1">
      <p className="font-medium">{rotulo}</p>
      <div className="flex gap-2">
        <code className="flex-1 break-all rounded bg-muted px-2 py-1 text-xs">{valor}</code>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            void copyToClipboard(valor);
            toast.success("Copiado.");
          }}
        >
          Copiar
        </Button>
      </div>
    </div>
  );
}

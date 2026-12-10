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
import { SecretariaDoEscritorio } from "./secretaria";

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
      <div className="grid gap-3" data-testid="facejus-ocupado-pela-locadora">
        <article className="rounded-lg border border-slate-400/40 bg-slate-500/10 p-4">
          <h2 className="text-base font-medium">Uma empresa, uma plataforma</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            O CRM guarda uma ligação por empresa. MOOPE e FaceJus usam a mesma vaga.
            Ligar o FaceJus aqui apagaria a ligação do MOOPE. O FaceJus pede outra empresa.
          </p>
        </article>
        <article className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-4">
          <h2 className="text-base font-medium">Esta empresa está ligada ao MOOPE</h2>
          <p className="mt-2 text-sm leading-relaxed">
            MOOPE é a gestão de frotas. Cadastro, oferta e boleto ficam nessa integração.
          </p>
          <Button asChild variant="outline" className="mt-3 h-11">
            <Link href="/app/integrations/moope">Abrir Integração MOOPE</Link>
          </Button>
        </article>
        <article className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-4">
          <h2 className="text-base font-medium">Quero ligar o FaceJus</h2>
          <p className="mt-2 text-sm leading-relaxed">
            FaceJus é o escritório e a advocacia: cliente, processo e funil.
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            <li>Crie ou entre em outra empresa do CRM, uma que ainda não esteja ligada ao MOOPE.</li>
            <li>No FaceJus, Administração, Ligar o CRM.</li>
            <li>Entre com o e-mail e a senha dessa outra empresa e confirme.</li>
          </ol>
        </article>
      </div>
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
                Isto só aparece se a ligação foi feita à mão. No caminho normal, o botão do
                escritório guarda tudo sozinho.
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
                ? "No FaceJus, Administração, Ligar o CRM. O botão abre esta conta e confirma. As chaves não aparecem."
                : "A ligação começa no FaceJus, o escritório e a advocacia. Este botão daqui é o caminho de quem não consegue abrir aquela tela."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {conexao?.public_url ? (
              <p className="text-sm text-muted-foreground">
                URL do CRM para colar no FaceJus:{" "}
                <code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                  {conexao.public_url}
                </code>
              </p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="webhook-facejus">Endereço dos avisos</Label>
              <Input
                id="webhook-facejus"
                placeholder="Preenchido quando o FaceJus liga"
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                O botão do FaceJus preenche este endereço. Sem ele, o CRM não avisa conversa
                aberta, coluna mudada nem telefone descoberto. O cliente e o processo continuam
                chegando pela ligação.
              </p>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              O mapa do que entra, do que volta e do que a inteligência vê está na outra aba e na{" "}
              <Link href={CAMINHO_DO_ESCRITORIO} className="underline">
                página pública
              </Link>
              .
            </p>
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
        {porta === "escritorio" && ligada ? <SecretariaDoEscritorio /> : null}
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

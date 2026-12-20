"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Contact = {
  id: string;
  name: string;
  phone: string;
  lead_enabled: boolean;
  reply_enabled: boolean;
  copy_enabled: boolean;
};

type Config = {
  contacts: Contact[];
  secret_configured: boolean;
  assessor_ok?: boolean;
  assessor_error?: string | null;
};

const MAX = 12;

function unwrap<T>(json: unknown): T {
  const r = json as { data?: T; error?: { message?: string } };
  if (r.error?.message) throw new Error(r.error.message);
  return r.data as T;
}

function chave(phone: string): string {
  return phone.replace(/\D/g, "").slice(-11);
}

function avisarResultado(data: Config) {
  if (data.assessor_error === "secret_missing") {
    toast.message("Lista salva no CRM. O aviso no WhatsApp ainda precisa do segredo do Assessor no servidor.");
    return;
  }
  if (data.assessor_error === "no_conversation") {
    toast.message("Número liberado. Peça para essa pessoa mandar um oi no Meu Assessor — senão o aviso não chega.");
    return;
  }
  if (data.assessor_ok === false) {
    toast.error("Salvei aqui, mas o Assessor não confirmou a liberação.");
    return;
  }
  toast.success("Salvo.");
}

export function AssessorAlertClient() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["assessor-config"],
    queryFn: async () => {
      const res = await fetch("/api/v1/integrations/assessor");
      return unwrap<Config>(await res.json());
    },
  });
  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  const [saving, setSaving] = useState(false);
  const lista = q.data?.contacts ?? [];

  async function salvar(next: Contact[]) {
    setSaving(true);
    try {
      const res = await fetch("/api/v1/integrations/assessor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contacts: next }),
      });
      const data = unwrap<Config>(await res.json());
      if (!res.ok) throw new Error("Não salvei.");
      avisarResultado(data);
      await qc.invalidateQueries({ queryKey: ["assessor-config"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.");
    } finally {
      setSaving(false);
    }
  }

  function adicionar() {
    const phone = fone.trim();
    const name = nome.trim();
    if (name.length < 2) {
      toast.error("Diga o nome de quem vai receber.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      toast.error("Telefone com DDD.");
      return;
    }
    if (lista.length >= MAX) {
      toast.error("No máximo 12 pessoas.");
      return;
    }
    if (lista.some((c) => chave(c.phone) === chave(phone))) {
      toast.error("Esse telefone já está na lista.");
      return;
    }
    setNome("");
    setFone("");
    void salvar([
      ...lista,
      {
        id: crypto.randomUUID(),
        name,
        phone,
        lead_enabled: true,
        reply_enabled: true,
        copy_enabled: false,
      },
    ]);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp do Meu Assessor</CardTitle>
        <CardDescription>
          Cada pessoa recebe no próprio Meu Assessor o aviso que você ligar. Cliente novo e lead que
          responde são dois avisos. Cópia de cada mensagem manda o que o cliente escreveu e o que
          a IA ou a equipe respondeu. A pessoa precisa já ter falado com o Meu Assessor. No Zap dela:
          “ligar alerta lead”, “desligar alerta lead”, “ligar alerta resposta”, “desligar alerta
          resposta”. Para o painel: “resumo”, “quantos leads novos”, “quantos iniciados”.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-muted-foreground">
          A comparação com o Squad, para levar na reunião, está neste{" "}
          <a className="underline underline-offset-4" href="/briefings/squad-para-tatiana.pdf">
            PDF público
          </a>
          .
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="assessor-nome">Nome</Label>
            <Input
              id="assessor-nome"
              placeholder="Tatiana"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="assessor-phone">Telefone (com DDD)</Label>
            <Input
              id="assessor-phone"
              inputMode="tel"
              placeholder="61 99999-0000"
              value={fone}
              onChange={(e) => setFone(e.target.value)}
            />
          </div>
          <Button type="button" disabled={saving} onClick={adicionar}>
            Adicionar
          </Button>
        </div>

        {q.data && !q.data.secret_configured ? (
          <p className="text-sm text-muted-foreground">
            O servidor do CRM ainda não tem o segredo do Assessor.
          </p>
        ) : null}

        {lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguém cadastrado. O CRM não avisa o Assessor.</p>
        ) : (
          <ul className="space-y-3">
            {lista.map((c) => (
              <li key={c.id} className="rounded-md border border-border p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                  <Input
                    aria-label="Nome"
                    defaultValue={c.name}
                    placeholder="Nome"
                    onBlur={(e) => {
                      const name = e.target.value.trim().slice(0, 80);
                      if (name === c.name) return;
                      void salvar(lista.map((item) => (item.id === c.id ? { ...item, name } : item)));
                    }}
                  />
                  <p className="text-sm text-muted-foreground">{c.phone}</p>
                </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void salvar(lista.filter((item) => item.id !== c.id))}
                  >
                    Remover
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={c.lead_enabled}
                      disabled={saving}
                      onCheckedChange={(ligado) =>
                        void salvar(
                          lista.map((item) =>
                            item.id === c.id ? { ...item, lead_enabled: ligado } : item,
                          ),
                        )
                      }
                    />
                    Alerta de lead
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={c.reply_enabled}
                      disabled={saving}
                      onCheckedChange={(ligado) =>
                        void salvar(
                          lista.map((item) =>
                            item.id === c.id ? { ...item, reply_enabled: ligado } : item,
                          ),
                        )
                      }
                    />
                    Alerta de resposta
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={c.copy_enabled === true}
                      disabled={saving}
                      onCheckedChange={(ligado) =>
                        void salvar(
                          lista.map((item) =>
                            item.id === c.id ? { ...item, copy_enabled: ligado } : item,
                          ),
                        )
                      }
                    />
                    Cópia de cada mensagem
                  </label>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";

import { FormSection } from "@/components/ds/FormSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const SUGESTOES = [
  "Sobre a empresa",
  "Produtos e serviços",
  "Preços e condições",
  "Regiões atendidas",
  "Horários",
  "Formas de pagamento",
  "Perguntas frequentes",
  "Políticas",
  "Garantias e regras",
  "Documentos necessários",
];

function comoFaq(titulo: string, texto: string): string {
  return `## Pergunta: ${titulo.trim() || "O que a empresa precisa que o sistema saiba?"}\n## Resposta: ${texto.trim()}`;
}

export function AdicionarConhecimento({
  agentId,
  onCriada,
}: {
  agentId: string;
  onCriada: () => void;
}) {
  const [titulo, setTitulo] = useState("Sobre a empresa");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [organizando, setOrganizando] = useState(false);
  const [organizado, setOrganizado] = useState<string | null>(null);

  async function salvar(tipo: "faq" | "policy") {
    if (texto.trim().length === 0) {
      toast.error("Escreva o que a empresa precisa que o sistema saiba.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/v1/ai/knowledge/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_id: agentId,
          source_type: tipo,
          name: titulo.trim() || "Cadastro da empresa",
          markdown_blob: comoFaq(titulo, texto),
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (res.status === 409 && tipo === "faq") {
        await salvar("policy");
        return;
      }
      if (!res.ok) {
        toast.error(json.error?.message ?? "Não consegui salvar.");
        return;
      }
      toast.success("Conhecimento salvo.");
      setTexto("");
      setOrganizado(null);
      onCriada();
    } catch {
      toast.error("Não consegui falar com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  async function organizar() {
    if (texto.trim().length < 8) {
      toast.error("Cole um pouco mais de texto para organizar.");
      return;
    }
    setOrganizando(true);
    try {
      const res = await fetch("/api/v1/ai/knowledge/organizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto, assunto: titulo }),
      });
      const json = (await res.json()) as {
        data?: { organizado: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        toast.error(json.error?.message ?? "Não consegui organizar agora.");
        return;
      }
      setOrganizado(json.data?.organizado ?? null);
    } catch {
      toast.error("Não consegui falar com o servidor.");
    } finally {
      setOrganizando(false);
    }
  }

  return (
    <FormSection
      testid="adicionar-conhecimento"
      titulo="Texto rápido"
      descricao="Cole o que a empresa precisa que o sistema saiba. Nada é salvo até você confirmar."
    >
      <div className="flex flex-wrap gap-2">
        {SUGESTOES.map((s) => {
          const escolhido = titulo === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={escolhido}
              className={
                escolhido
                  ? "rounded-full !bg-[#1677ff] px-3 py-1 text-xs font-semibold !text-white"
                  : "rounded-full bg-[var(--color-bg)] px-3 py-1 text-xs font-medium text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
              }
              onClick={() => setTitulo(s)}
            >
              {s}
            </button>
          );
        })}
      </div>
      <div className="space-y-2">
        <Label htmlFor="conhecimento-titulo">Assunto</Label>
        <Input
          id="conhecimento-titulo"
          data-testid="conhecimento-titulo"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="conhecimento-texto">Conteúdo</Label>
        <Textarea
          id="conhecimento-texto"
          data-testid="conhecimento-texto"
          rows={6}
          placeholder="Ex.: Martelete Bosch 5kg. Locação mínima: 1 diária."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={organizando || texto.trim().length < 8}
          onClick={() => void organizar()}
          data-testid="conhecimento-organizar"
        >
          {organizando ? "Organizando…" : "Organizar com IA"}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={enviando}
          onClick={() => void salvar("faq")}
        >
          {enviando ? "Salvando…" : "Salvar conhecimento"}
        </Button>
      </div>
      {organizado ? (
        <div className="grid gap-3 md:grid-cols-2" data-testid="conhecimento-organizar-preview">
          <div className="space-y-1 rounded-[12px] bg-[var(--color-bg)] p-3 ring-1 ring-[var(--color-border)]">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">Original</p>
            <p className="whitespace-pre-wrap text-sm">{texto}</p>
          </div>
          <div className="space-y-1 rounded-[12px] bg-[var(--color-bg)] p-3 ring-1 ring-[var(--color-border)]">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">Versão organizada</p>
            <p className="whitespace-pre-wrap text-sm">{organizado}</p>
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setTexto(organizado);
                setOrganizado(null);
              }}
            >
              Usar versão organizada
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOrganizado(null)}>
              Manter original
            </Button>
          </div>
        </div>
      ) : null}
    </FormSection>
  );
}

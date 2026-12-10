"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTeamMembers } from "@/hooks/team/useTeamMembers";

interface Cidade {
  nome: string;
  advogado_user_id: string | null;
}

interface Config {
  agente_ligado: boolean;
  expediente: { timezone: string; start: string; end: string; weekdays: number[] };
  cidades: Cidade[];
  secretaria_user_id: string | null;
  motivo?: string | null;
}

const MOTIVO: Record<string, string> = {
  nao_e_escritorio: "Ligue o Facejus nesta empresa antes de ligar a secretaria.",
  no_channel: "Conecte o WhatsApp antes. Sem canal, a secretaria não tem por onde falar.",
  canal_ocupado: "Este WhatsApp já tem outro assistente publicado. Pause o outro em Agentes e ligue de novo.",
  sem_chave: "Falta a chave de inteligência em IA, Credenciais.",
  no_model: "A lista de modelos ainda não chegou. Tente de novo em alguns minutos.",
};

function unwrap<T>(json: unknown): T {
  const r = json as { data?: T; error?: { message?: string } };
  if (r.error?.message) throw new Error(r.error.message);
  return r.data as T;
}

export function SecretariaDoEscritorio() {
  const qc = useQueryClient();
  const equipe = useTeamMembers();
  const consulta = useQuery({
    queryKey: ["secretaria-escritorio"],
    queryFn: async () => {
      const res = await fetch("/api/v1/integrations/facejus/secretaria");
      return unwrap<Config>(await res.json());
    },
  });
  const [rascunho, setRascunho] = useState<Config | null>(null);
  const [pendente, setPendente] = useState(false);
  const config = rascunho ?? consulta.data ?? null;

  const salvar = async (proxima: Config) => {
    setPendente(true);
    try {
      const res = await fetch("/api/v1/integrations/facejus/secretaria", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          agente_ligado: proxima.agente_ligado,
          expediente: proxima.expediente,
          cidades: proxima.cidades
            .map((c) => ({ nome: c.nome.trim(), advogado_user_id: c.advogado_user_id }))
            .filter((c) => c.nome.length > 0),
          secretaria_user_id: proxima.secretaria_user_id,
        }),
      });
      const data = unwrap<Config>(await res.json());
      setRascunho(data);
      qc.setQueryData(["secretaria-escritorio"], data);
      if (data.motivo && MOTIVO[data.motivo]) {
        toast.error(MOTIVO[data.motivo]);
      } else if (data.agente_ligado) {
        toast.success("Secretaria ligada. Ela fala à noite, no fim de semana e no feriado.");
      } else {
        toast.success("Secretaria desligada. O WhatsApp fica com a equipe.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setPendente(false);
    }
  };

  if (!config) {
    return <p className="text-sm text-muted-foreground">Carregando a secretaria…</p>;
  }

  const pessoas = (equipe.data?.data ?? []).filter((m) => !m.revoked_at && m.role !== "viewer");

  return (
    <Card data-testid="secretaria-do-escritorio">
      <CardHeader>
        <CardTitle>{config.agente_ligado ? "Secretaria ligada" : "Secretaria desligada"}</CardTitle>
        <CardDescription>
          Só para escritório ligado ao Facejus. Fora do expediente, no fim de semana e no feriado
          nacional ela marca consulta presencial. No horário abaixo, quem responde é a equipe.
          O modelo preferido é o Claude Haiku, mais leve e com ferramenta. Se a chave não tiver
          esse modelo, entra o substituto mais leve que ainda marca horário.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-11"
            disabled={pendente || config.agente_ligado}
            onClick={() => void salvar({ ...config, agente_ligado: true })}
          >
            Ligar secretaria
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={pendente || !config.agente_ligado}
            onClick={() => void salvar({ ...config, agente_ligado: false })}
          >
            Desligar
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="expediente-inicio">Expediente começa</Label>
            <Input
              id="expediente-inicio"
              type="time"
              value={config.expediente.start}
              onChange={(e) =>
                setRascunho({ ...config, expediente: { ...config.expediente, start: e.target.value } })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expediente-fim">Expediente termina</Label>
            <Input
              id="expediente-fim"
              type="time"
              value={config.expediente.end}
              onChange={(e) =>
                setRascunho({ ...config, expediente: { ...config.expediente, end: e.target.value } })
              }
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="secretaria-user">Quem distribui quando a cidade não tem advogado</Label>
          <select
            id="secretaria-user"
            className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
            value={config.secretaria_user_id ?? ""}
            onChange={(e) => setRascunho({ ...config, secretaria_user_id: e.target.value || null })}
          >
            <option value="">Ainda não escolhi</option>
            {pessoas.map((p) => (
              <option key={p.user_id} value={p.user_id}>
                {p.full_name || p.email || "Pessoa da equipe"}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Cidades</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Uma cidade por linha. Se escolher um advogado, a consulta cai na agenda dele.
            Sem advogado, cai em quem distribui.
          </p>
          {config.cidades.map((cidade, i) => (
            <div key={`${cidade.nome}-${i}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                aria-label={`Cidade ${i + 1}`}
                value={cidade.nome}
                onChange={(e) => {
                  const cidades = config.cidades.slice();
                  cidades[i] = { ...cidade, nome: e.target.value };
                  setRascunho({ ...config, cidades });
                }}
              />
              <select
                aria-label={`Advogado da cidade ${i + 1}`}
                className="min-h-11 rounded-md border bg-background px-3 text-sm"
                value={cidade.advogado_user_id ?? ""}
                onChange={(e) => {
                  const cidades = config.cidades.slice();
                  cidades[i] = { ...cidade, advogado_user_id: e.target.value || null };
                  setRascunho({ ...config, cidades });
                }}
              >
                <option value="">Secretaria distribui</option>
                {pessoas.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.full_name || p.email || "Pessoa da equipe"}
                  </option>
                ))}
              </select>
              <Button
                variant="ghost"
                className="min-h-11"
                onClick={() =>
                  setRascunho({ ...config, cidades: config.cidades.filter((_, j) => j !== i) })
                }
              >
                Tirar
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() =>
              setRascunho({ ...config, cidades: [...config.cidades, { nome: "", advogado_user_id: null }] })
            }
          >
            Adicionar cidade
          </Button>
        </div>
        <Button className="min-h-11" disabled={pendente} onClick={() => void salvar(config)}>
          Salvar horário e cidades
        </Button>
      </CardContent>
    </Card>
  );
}

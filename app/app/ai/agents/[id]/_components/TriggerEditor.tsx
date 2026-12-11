"use client";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface FaixaDoDia {
  inicio: string;
  fim: string;
  diaInteiro?: boolean;
}

export interface BusinessHoursValue {
  timezone: string;
  start: string;
  end: string;
  weekdays: number[];
  /** Ausente = atende no feriado se o dia da semana estiver na grade. */
  feriados?: "seguir" | "fechar";
  /** Ausente = um horário só (`start`/`end`) para os dias marcados. */
  dias?: Partial<Record<number, FaixaDoDia>>;
}

export interface TriggerValue {
  events: ("message")[];
  filters: {
    ignore_groups: boolean;
    ignore_self: boolean;
    keyword_regex: string | null;
    business_hours: BusinessHoursValue | null;
  };
  concurrency: "one_per_conversation" | "one_per_contact";
}

interface Props {
  value: TriggerValue;
  onChange: (v: TriggerValue) => void;
  disabled?: boolean;
}

const WEEKDAYS = [
  { id: 0, label: "Dom" },
  { id: 1, label: "Seg" },
  { id: 2, label: "Ter" },
  { id: 3, label: "Qua" },
  { id: 4, label: "Qui" },
  { id: 5, label: "Sex" },
  { id: 6, label: "Sáb" },
];

export function TriggerEditor({ value, onChange, disabled }: Props) {
  function patchFilters(p: Partial<TriggerValue["filters"]>) {
    onChange({ ...value, filters: { ...value.filters, ...p } });
  }

  const bh = value.filters.business_hours;

  function setBhEnabled(enabled: boolean) {
    if (!enabled) {
      patchFilters({ business_hours: null });
      return;
    }
    const base = bh ?? {
      timezone: "America/Sao_Paulo",
      start: "08:00",
      end: "20:00",
      weekdays: [1, 2, 3, 4, 5],
      feriados: "seguir" as const,
    };
    gravar(base, materializar(base), base.feriados ?? "seguir");
  }

  function materializar(atual: BusinessHoursValue): Partial<Record<number, FaixaDoDia>> {
    if (atual.dias && Object.keys(atual.dias).length > 0) {
      const copia: Partial<Record<number, FaixaDoDia>> = {};
      for (const [chave, faixa] of Object.entries(atual.dias)) {
        const dia = Number(chave);
        if (Number.isInteger(dia) && faixa) copia[dia] = faixa;
      }
      return copia;
    }
    const copia: Partial<Record<number, FaixaDoDia>> = {};
    for (const dia of atual.weekdays) copia[dia] = { inicio: atual.start, fim: atual.end };
    return copia;
  }

  function gravar(
    atual: BusinessHoursValue,
    dias: Partial<Record<number, FaixaDoDia>>,
    feriados: "seguir" | "fechar",
  ) {
    const ativos = WEEKDAYS.map((d) => d.id).filter((dia) => dias[dia]);
    const primeira = ativos.length > 0 ? dias[ativos[0]!] : undefined;
    patchFilters({
      business_hours: {
        timezone: atual.timezone,
        start: primeira?.diaInteiro ? "00:00" : primeira?.inicio ?? atual.start,
        end: primeira?.diaInteiro ? "23:59" : primeira?.fim ?? atual.end,
        weekdays: ativos,
        feriados,
        dias,
      },
    });
  }

  function faixaVisivel(dia: number): FaixaDoDia | null {
    if (!bh) return null;
    if (bh.dias && Object.keys(bh.dias).length > 0) return bh.dias[dia] ?? null;
    if (!bh.weekdays.includes(dia)) return null;
    return { inicio: bh.start, fim: bh.end };
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>O que faz ele responder</Label>
        <div className="mt-1 flex flex-wrap gap-2">
          {(["message"] as const).map((ev) => {
            const checked = value.events.includes(ev);
            return (
              <label
                key={ev}
                className="flex cursor-pointer items-center gap-2 rounded border border-border/60 px-2 py-1 text-xs"
              >
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-primary"
                  checked={checked}
                  onChange={() =>
                    onChange({
                      ...value,
                      events: checked
                        ? (value.events.filter((e) => e !== ev) as TriggerValue["events"])
                        : ([...value.events, ev] as TriggerValue["events"]),
                    })
                  }
                  disabled={disabled}
                />
                {/* `message` é o nome do evento no wire; na tela vale o que ele
                    significa para quem lê. */}
                {ev === "message" ? "Uma mensagem nova do cliente" : ev}
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex items-center gap-2">
          <Switch
            checked={value.filters.ignore_groups}
            onCheckedChange={(v) => patchFilters({ ignore_groups: v })}
            disabled={disabled}
            id="ignore_groups"
          />
          <Label htmlFor="ignore_groups">Não responder em grupos</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            checked={value.filters.ignore_self}
            onCheckedChange={(v) => patchFilters({ ignore_self: v })}
            disabled={disabled}
            id="ignore_self"
          />
          <Label htmlFor="ignore_self">Não responder às mensagens que saem do seu próprio número</Label>
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="keyword_regex">Só responder quando a mensagem falar de algo específico (opcional)</Label>
        <Input
          id="keyword_regex"
          value={value.filters.keyword_regex ?? ""}
          onChange={(e) =>
            patchFilters({ keyword_regex: e.target.value.trim() === "" ? null : e.target.value })
          }
          placeholder="Ex.: pedido|status|orçamento"
          disabled={disabled}
          spellCheck={false}
        />
        <p className="text-xs text-muted-foreground">
          Deixe em branco para o agente responder a tudo. Se preencher, ele só entra
          quando a mensagem contiver uma dessas palavras — separe por barra vertical
          (|). Aceita expressão regular, para quem já conhece.
        </p>
      </div>

      <div className="space-y-1">
        <Label>Quantos atendimentos ao mesmo tempo</Label>
        <Select
          value={value.concurrency}
          onValueChange={(v) => onChange({ ...value, concurrency: v as TriggerValue["concurrency"] })}
          disabled={disabled}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="one_per_conversation">Um de cada vez por conversa</SelectItem>
            <SelectItem value="one_per_contact">Um de cada vez por cliente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3 rounded-md border border-border/60 p-3">
        <div className="flex items-center gap-2">
          <Switch
            checked={!!bh}
            onCheckedChange={setBhEnabled}
            disabled={disabled}
            id="bh_enabled"
          />
          <Label htmlFor="bh_enabled">Usar grade de horário</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          {bh
            ? "Fora da grade a mensagem espera a próxima abertura. Não se perde."
            : "Desligada: atende a qualquer hora. É o que já vale para quem está no ar."}
        </p>
        {bh ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="bh_tz">Fuso horário</Label>
              <Input
                id="bh_tz"
                value={bh.timezone}
                onChange={(e) =>
                  patchFilters({ business_hours: { ...bh, timezone: e.target.value } })
                }
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              {WEEKDAYS.map((dia) => {
                const faixa = faixaVisivel(dia.id);
                const cruza = Boolean(faixa && !faixa.diaInteiro && faixa.fim < faixa.inicio);
                return (
                  <div key={dia.id} className="rounded border border-border/50 p-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex w-16 items-center gap-2">
                        <Switch
                          checked={!!faixa}
                          onCheckedChange={(ligado) => {
                            const dias = materializar(bh);
                            if (ligado) dias[dia.id] = { inicio: "08:00", fim: "20:00" };
                            else delete dias[dia.id];
                            gravar(bh, dias, bh.feriados ?? "seguir");
                          }}
                          disabled={disabled}
                          id={`bh_dia_${dia.id}`}
                        />
                        <Label htmlFor={`bh_dia_${dia.id}`}>{dia.label}</Label>
                      </div>
                      {faixa ? (
                        <>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={!!faixa.diaInteiro}
                              onCheckedChange={(inteiro) => {
                                const dias = materializar(bh);
                                dias[dia.id] = inteiro
                                  ? { inicio: "00:00", fim: "23:59", diaInteiro: true }
                                  : { inicio: "08:00", fim: "20:00" };
                                gravar(bh, dias, bh.feriados ?? "seguir");
                              }}
                              disabled={disabled}
                              id={`bh_inteiro_${dia.id}`}
                            />
                            <Label htmlFor={`bh_inteiro_${dia.id}`} className="text-xs font-normal">
                              O dia inteiro
                            </Label>
                          </div>
                          {faixa.diaInteiro ? null : (
                            <div className="flex items-center gap-2">
                              <Input
                                type="time"
                                aria-label={`${dia.label} início`}
                                value={faixa.inicio}
                                onChange={(e) => {
                                  const dias = materializar(bh);
                                  dias[dia.id] = { ...faixa, inicio: e.target.value };
                                  gravar(bh, dias, bh.feriados ?? "seguir");
                                }}
                                disabled={disabled}
                                className="w-32"
                              />
                              <span className="text-xs text-muted-foreground">até</span>
                              <Input
                                type="time"
                                aria-label={`${dia.label} fim`}
                                value={faixa.fim}
                                onChange={(e) => {
                                  const dias = materializar(bh);
                                  dias[dia.id] = { ...faixa, fim: e.target.value };
                                  gravar(bh, dias, bh.feriados ?? "seguir");
                                }}
                                disabled={disabled}
                                className="w-32"
                              />
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">não atende</span>
                      )}
                    </div>
                    {cruza ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Segue até {faixa?.fim} do dia seguinte.
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {bh.weekdays.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nenhum dia marcado: a grade não vale e o agente continua atendendo a qualquer hora.
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <Switch
                checked={(bh.feriados ?? "seguir") !== "fechar"}
                onCheckedChange={(atende) =>
                  gravar(bh, materializar(bh), atende ? "seguir" : "fechar")
                }
                disabled={disabled}
                id="bh_feriado"
              />
              <Label htmlFor="bh_feriado">Atende em feriado nacional</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Feriados nacionais do Brasil, o calendário que o sistema já usa (2026 a 2030).
              Desligado, nesse dia a resposta espera o próximo dia aberto — inclusive a madrugada
              que vinha do dia anterior. Uma sexta comum das 18h às 24h continua aberta.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  GradeDeHorario,
  type BusinessHoursValue,
  type FaixaDoDia,
} from "./GradeDeHorario";

export type { BusinessHoursValue, FaixaDoDia };

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

export function TriggerEditor({ value, onChange, disabled }: Props) {
  function patchFilters(p: Partial<TriggerValue["filters"]>) {
    onChange({ ...value, filters: { ...value.filters, ...p } });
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

      <GradeDeHorario
        value={value.filters.business_hours}
        onChange={(business_hours) => patchFilters({ business_hours })}
        disabled={disabled}
      />
    </div>
  );
}

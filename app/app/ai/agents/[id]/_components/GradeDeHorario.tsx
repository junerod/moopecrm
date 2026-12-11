"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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

const WEEKDAYS = [
  { id: 0, label: "Dom", nome: "domingo" },
  { id: 1, label: "Seg", nome: "segunda" },
  { id: 2, label: "Ter", nome: "terça" },
  { id: 3, label: "Qua", nome: "quarta" },
  { id: 4, label: "Qui", nome: "quinta" },
  { id: 5, label: "Sex", nome: "sexta" },
  { id: 6, label: "Sáb", nome: "sábado" },
];

function fraseDaFaixa(faixa: FaixaDoDia | null): string {
  if (!faixa) return "não responde";
  if (faixa.diaInteiro) return "responde o dia inteiro";
  if (faixa.fim < faixa.inicio) {
    return `responde das ${faixa.inicio} até as ${faixa.fim} da manhã seguinte`;
  }
  return `responde das ${faixa.inicio} às ${faixa.fim}`;
}

function nomesDosDias(ids: number[]): string {
  const nomes = ids.map((id) => WEEKDAYS.find((d) => d.id === id)?.nome ?? "");
  if (nomes.length <= 1) return nomes[0] ?? "";
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`;
  return `de ${nomes[0]} a ${nomes[nomes.length - 1]}`;
}

interface Props {
  value: BusinessHoursValue | null;
  onChange: (v: BusinessHoursValue | null) => void;
  disabled?: boolean;
}

export function GradeDeHorario({ value, onChange, disabled }: Props) {
  const bh = value;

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
    onChange({
      timezone: atual.timezone,
      start: primeira?.diaInteiro ? "00:00" : (primeira?.inicio ?? atual.start),
      end: primeira?.diaInteiro ? "23:59" : (primeira?.fim ?? atual.end),
      weekdays: ativos,
      feriados,
      dias,
    });
  }

  function ligar(enabled: boolean) {
    if (!enabled) {
      onChange(null);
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

  function faixaVisivel(dia: number): FaixaDoDia | null {
    if (!bh) return null;
    if (bh.dias && Object.keys(bh.dias).length > 0) return bh.dias[dia] ?? null;
    if (!bh.weekdays.includes(dia)) return null;
    return { inicio: bh.start, fim: bh.end };
  }

  const resumo = (() => {
    if (!bh) return "";
    const ordem = [1, 2, 3, 4, 5, 6, 0];
    const grupos: { ids: number[]; frase: string }[] = [];
    for (const id of ordem) {
      const frase = fraseDaFaixa(faixaVisivel(id));
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.frase === frase) ultimo.ids.push(id);
      else grupos.push({ ids: [id], frase });
    }
    return grupos
      .map((grupo) => {
        const quem = nomesDosDias(grupo.ids);
        return `${quem.charAt(0).toUpperCase()}${quem.slice(1)}, a IA ${grupo.frase}.`;
      })
      .join(" ");
  })();

  return (
    <div className="space-y-3 rounded-md border border-border/60 p-3">
      <div className="space-y-1">
        <p className="text-sm font-medium">Horário em que a IA responde</p>
        <p className="text-xs text-muted-foreground">
          O horário marcado é quando ela pode responder. Fora desse horário, ela não responde.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={!!bh}
          onCheckedChange={ligar}
          disabled={disabled}
          id="bh_enabled"
        />
        <Label htmlFor="bh_enabled">Só responder em alguns horários</Label>
      </div>
      <p className="text-xs text-muted-foreground">
        {bh
          ? "Ligada: vale o horário abaixo. Fora dele a mensagem espera e a IA não é chamada, então não gasta."
          : "Desligada: a IA responde a qualquer hora, todos os dias, inclusive feriado."}
      </p>
      {resumo ? <p className="text-sm">{resumo}</p> : null}
      {bh ? (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="bh_tz">Fuso dos horários</Label>
            <p className="text-xs text-muted-foreground">
              Os horários abaixo seguem este fuso. Para o Brasil, deixe America/Sao_Paulo.
            </p>
            <Input
              id="bh_tz"
              value={bh.timezone}
              onChange={(e) => onChange({ ...bh, timezone: e.target.value })}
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
                            Responde o dia inteiro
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
                      <span className="text-xs text-muted-foreground">a IA não responde neste dia</span>
                    )}
                  </div>
                  {cruza ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Começa às {faixa?.inicio} e para às {faixa?.fim} da manhã seguinte.
                      Das {faixa?.fim} às {faixa?.inicio} a IA fica parada.
                    </p>
                  ) : faixa?.diaInteiro ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Da meia-noite à meia-noite. Não para neste dia.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
          {bh.weekdays.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhum dia marcado: não há limite. A IA responde a qualquer hora.
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            <Switch
              checked={(bh.feriados ?? "seguir") !== "fechar"}
              onCheckedChange={(atende) => gravar(bh, materializar(bh), atende ? "seguir" : "fechar")}
              disabled={disabled}
              id="bh_feriado"
            />
            <Label htmlFor="bh_feriado">Responder também em feriado nacional</Label>
          </div>
          <p className="text-xs text-muted-foreground">
            Ligado: no feriado vale o mesmo horário daquele dia da semana. Desligado: a IA
            não responde no feriado. São os feriados nacionais do Brasil. Para gravar,
            clique em Salvar no alto da página.
          </p>
        </div>
      ) : null}
    </div>
  );
}

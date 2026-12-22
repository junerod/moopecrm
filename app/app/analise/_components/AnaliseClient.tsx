"use client";

import { useState } from "react";

import { AppCard } from "@/components/ds/AppCard";
import { useSupervisao } from "@/hooks/supervisao/useSupervisao";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { rotuloDoPeriodo, type PeriodoDoRetrato } from "@/lib/analise/retrato";
import { PaperPlaneTilt } from "@/lib/ui/icons";

const PERIODOS: PeriodoDoRetrato[] = ["hoje", "7d", "30d"];

const PERGUNTAS = [
  "Quem está esperando agora?",
  "Quem esfriou e não tem retorno?",
  "Onde estão os negócios abertos?",
  "A equipe está dando conta da fila?",
];

interface Mensagem {
  papel: "gestor" | "analise";
  texto: string;
  consultas?: string[];
}

export function AnaliseClient({
  veAtendimento,
  veFunis,
}: {
  veAtendimento: boolean;
  veFunis: boolean;
}) {
  const [periodo, setPeriodo] = useState<PeriodoDoRetrato>("7d");
  const supervisao = useSupervisao(periodo, true);
  const dados = supervisao.data;
  const funil = dados?.funil ?? [];
  const maxFunil = Math.max(1, ...funil.map((e) => e.count));
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [rascunho, setRascunho] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function perguntar(texto: string) {
    const pergunta = texto.trim();
    if (!pergunta || enviando) return;
    setErro(null);
    setRascunho("");
    const historico = mensagens.map((m) => ({ papel: m.papel, texto: m.texto }));
    setMensagens((atual) => [...atual, { papel: "gestor", texto: pergunta }]);
    setEnviando(true);
    try {
      const res = await apiClient.post<{
        data: { texto: string; consultas: string[] };
      }>(
        "/api/v1/analise/conversa",
        { pergunta, periodo, historico },
        { timeoutMs: 55_000 },
      );
      setMensagens((atual) => [
        ...atual,
        {
          papel: "analise",
          texto: res.data.texto,
          consultas: res.data.consultas,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Não consegui responder agora. O retrato continua.";
      setErro(msg);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" data-testid="analise-periodo">
          {PERIODOS.map((p) => (
            <button
              key={p}
              type="button"
              className={`min-h-11 rounded-full border px-4 text-sm ${
                periodo === p
                  ? "border-transparent bg-[var(--moope-primary)] text-white"
                  : "border-[var(--color-border)] bg-[var(--color-surface)]"
              }`}
              onClick={() => setPeriodo(p)}
            >
              {rotuloDoPeriodo(p)}
            </button>
          ))}
        </div>

        {supervisao.isError ? (
          <p className="text-sm text-[var(--color-error-fg)]">
            O retrato não carregou. O chat ainda pode consultar a operação.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {veAtendimento ? (
            <>
              <Cartao
                titulo="Na fila agora"
                valor={dados?.atendimento.fila}
                nota="Quem espera atendimento neste momento. Não muda com o período."
                carregando={supervisao.isLoading}
              />
              <Cartao
                titulo="Conversas abertas"
                valor={dados?.atendimento.conversas_abertas}
                nota="Fios ainda sem encerrar."
                carregando={supervisao.isLoading}
              />
            </>
          ) : null}
          {veFunis ? (
            <>
              <Cartao
                titulo="Sem próximo passo"
                valor={dados?.comercial.sem_proxima_acao}
                nota="Demandas abertas sem um passo marcado. Não depende do período."
                carregando={supervisao.isLoading}
              />
              <Cartao
                titulo="Atrasadas"
                valor={dados?.comercial.atrasadas}
                nota="Passaram do prazo combinado."
                carregando={supervisao.isLoading}
              />
            </>
          ) : null}
        </div>

        {veFunis ? (
        <AppCard testid="analise-funil">
          <h2 className="text-[15px] font-medium">Negócios abertos por etapa</h2>
          <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
            É a foto de agora. Ganhos e perdidos do período ficam nos números ao lado:{" "}
            {supervisao.isLoading
              ? "…"
              : `${dados?.comercial.ganhos ?? 0} ganhos, ${dados?.comercial.perdidos ?? 0} perdidos, ${dados?.comercial.leads_novos ?? 0} novos.`}
          </p>
          {funil.length === 0 && !supervisao.isLoading ? (
            <p className="mt-4 text-sm text-[var(--color-text-muted)]">Nenhuma etapa aberta.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {funil.map((etapa) => (
                <li key={etapa.stage_id}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="truncate">{etapa.stage_name}</span>
                    <span className="shrink-0 tabular-nums text-[var(--color-text-muted)]">
                      {etapa.count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--moope-primary)]"
                      style={{ width: `${Math.max(etapa.count === 0 ? 0 : 4, (etapa.count / maxFunil) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AppCard>
        ) : (
          <AppCard testid="analise-funil-oculto">
            <p className="text-sm text-[var(--color-text-muted)]">
              O funil não entra neste diagnóstico: ele não está liberado para você.
            </p>
          </AppCard>
        )}
      </div>

      <AppCard testid="analise-chat" className="flex min-h-[28rem] flex-col lg:sticky lg:top-4">
        <h2 className="text-[15px] font-medium">Pergunte sobre esta operação</h2>
        <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
          A resposta usa o modelo já conectado. Quando precisa de detalhe, consulta a fila, o funil,
          os retornos e, se a locadora estiver ligada, placa e contrato. O gráfico da esquerda não
          sai do texto: sai da contagem.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {PERGUNTAS.filter((p) => {
            if (!veAtendimento && (p.includes("esperando") || p.includes("fila"))) return false;
            if (!veFunis && (p.includes("negócios") || p.includes("esfriou"))) return false;
            return true;
          }).map((p) => (
            <button
              key={p}
              type="button"
              className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-left text-[12px] hover:bg-[var(--color-surface-elevated)]"
              onClick={() => void perguntar(p)}
              disabled={enviando}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite">
          {mensagens.length === 0 ? (
            <p className="text-[13px] text-[var(--color-text-muted)]">
              Comece por uma pergunta pronta ou escreva a sua. O fio lembra o que você já perguntou
              nesta visita.
            </p>
          ) : (
            mensagens.map((m, i) => (
              <div
                key={`${m.papel}-${i}`}
                className={
                  m.papel === "gestor"
                    ? "ml-8 rounded-2xl bg-[var(--moope-primary-bg)] px-3 py-2 text-[14px]"
                    : "mr-6 text-[14px] leading-relaxed"
                }
              >
                <p className="whitespace-pre-wrap">{m.texto}</p>
                {m.consultas && m.consultas.length > 0 ? (
                  <p className="mt-2 text-[12px] text-[var(--color-text-muted)]">
                    Consultou: {m.consultas.join(" · ")}
                  </p>
                ) : null}
              </div>
            ))
          )}
          {enviando ? (
            <p className="text-[13px] text-[var(--color-text-muted)]">Consultando a operação…</p>
          ) : null}
          {erro ? <p className="text-[13px] text-[var(--color-error-fg)]">{erro}</p> : null}
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void perguntar(rascunho);
          }}
        >
          <label className="sr-only" htmlFor="analise-pergunta">
            Pergunta sobre a operação
          </label>
          <input
            id="analise-pergunta"
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            placeholder="Pergunte sobre a fila, o funil, um cliente…"
            maxLength={2000}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm"
            disabled={enviando}
          />
          <button
            type="submit"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--moope-primary)] text-white disabled:opacity-50"
            disabled={enviando || rascunho.trim().length === 0}
            aria-label="Enviar pergunta"
          >
            <PaperPlaneTilt size={18} weight="fill" />
          </button>
        </form>
      </AppCard>
    </div>
  );
}

function Cartao({
  titulo,
  valor,
  nota,
  carregando,
}: {
  titulo: string;
  valor: number | undefined;
  nota: string;
  carregando: boolean;
}) {
  return (
    <AppCard>
      <p className="text-[12px] text-[var(--color-text-muted)]">{titulo}</p>
      <p className="mt-1 text-[28px] font-semibold tabular-nums leading-none">
        {carregando || valor === undefined ? "…" : valor}
      </p>
      <p className="mt-2 text-[12px] leading-snug text-[var(--color-text-muted)]">{nota}</p>
    </AppCard>
  );
}

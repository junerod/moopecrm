"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useCampanhas, useCancelarCampanha } from "@/hooks/campanhas/useCampanhas";
import { lerSettings, statusVisual } from "@/lib/campanhas/settings";
import { rotuloStatusCampanha } from "@/lib/campanhas/rotulos";
import { faixaDaCampanha, type FaixaDaCampanha } from "@/lib/campanhas/faixa";
import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { PainelDeAjuda } from "@/components/ajuda/PainelDeAjuda";
import { AppCard } from "@/components/ds/AppCard";
import { EmptyState } from "@/components/ds/EmptyState";
import { Megaphone } from "@/lib/ui/icons";
import { CompararCampanhas } from "./comparar";

const FAIXAS: Array<{ id: FaixaDaCampanha; titulo: string; ajuda: string }> = [
  { id: "no_ar", titulo: "No ar", ajuda: "Enviando agora ou já com hora marcada." },
  { id: "preparando", titulo: "Preparando", ajuda: "Rascunho ou fila ainda montando." },
  { id: "encerradas", titulo: "Encerradas", ajuda: "Concluída, cancelada ou que falhou." },
];

export function CampanhasClient({
  podeEnviar,
  podeInstagram,
}: {
  podeEnviar: boolean;
  podeInstagram: boolean;
}) {
  const lista = useCampanhas();
  const cancelar = useCancelarCampanha();
  const items = lista.data ?? [];
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [faixa, setFaixa] = useState<FaixaDaCampanha | null>(null);

  function marcarParaComparar(id: string) {
    setEscolhidas((atual) => {
      if (atual.includes(id)) return atual.filter((x) => x !== id);
      if (atual.length >= 2) return [atual[1]!, id];
      return [...atual, id];
    });
  }

  const par = escolhidas
    .map((id) => items.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof items[number]> => Boolean(c));

  const contagem = (alvo: FaixaDaCampanha) =>
    items.filter((c) => faixaDaCampanha(statusVisual(c.status, lerSettings(c.settings))) === alvo).length;

  const visiveis = items.filter((c) => {
    if (!faixa) return true;
    return faixaDaCampanha(statusVisual(c.status, lerSettings(c.settings))) === faixa;
  });

  const COR_FAIXA: Record<FaixaDaCampanha, string> = {
    no_ar: "#0f766e",
    preparando: "#b45309",
    encerradas: "#0b1f3a",
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <AjudaDaTela
          testid="ajuda-campanhas"
          titulo="Como funciona uma campanha"
          texto="É um recado para várias pessoas. O cartão colorido filtra o que está no ar, o que ainda prepara e o que já encerrou. A lista mostra o canal, o ritmo, quantas saíram e se pausou."
          passos={[
            "Criar campanha — escolha o motivo.",
            "Marque o público e escreva o texto. O nome da pessoa entra no rascunho.",
            "Celular só fala com quem já conversou. Número com modelo aprovado avisa a base.",
            "Abra a campanha para ver quem ficou de fora e por quê.",
          ]}
          capitulo="campanhas"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--color-text-muted)]">
          {podeEnviar
            ? "Clique numa campanha para ver o que saiu, quem respondeu e o que falhou."
            : "Você pode consultar campanhas. Envio é de manager/admin."}
        </p>
        {podeEnviar ? (
          <Button asChild data-testid="campanha-nova">
            <Link href="/app/campanhas/nova">+ Criar campanha</Link>
          </Button>
        ) : null}
      </div>

      <PainelDeAjuda
        testid="campanha-ajuda"
        titulo="Como funciona uma campanha"
        texto="É um recado para várias pessoas. O tipo do número muda o que pode sair: celular só fala com quem já conversou; número com modelo aprovado avisa a base. Os cartões abaixo filtram o que está no ar, o que ainda prepara e o que já encerrou."
        passos={[
          "Criar campanha — escolha o motivo.",
          "Marque o público e escreva o texto. {{nome}} vira o nome no rascunho.",
          "No canal, escolha o número. Celular: a fila para fora do horário e no teto do dia. Modelo aprovado: escolha o modelo — é ele que o WhatsApp envia.",
          "Abra a campanha. Quem ficou de fora tem o motivo em português. Se a fila pausou, o motivo fica no topo.",
        ]}
        href="/app/manual#campanhas"
      />

      {podeInstagram ? (
        <AppCard testid="campanha-instagram">
          <p className="text-sm font-semibold">Campanha no Instagram é um post, não uma lista</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-muted)]">
            Direct em massa não existe. O caminho é: rascunho, aprovação, imagem em https, publicar.
            Comentário e Direct caem na caixa. A resposta privada sai uma vez, quando alguém pede.
            Post turbinado fica em Instagram, na aba Anúncios: esta lista não mostra verba de anúncio.
          </p>
          <ol className="mt-3 space-y-1 text-sm text-[var(--color-text)]">
            <li>1. Conecte a conta em Conexões, se ainda não conectou.</li>
            <li>2. Abra Instagram e guarde o rascunho.</li>
            <li>3. Aprove e publique. Sem imagem pública, a legenda fica guardada.</li>
            <li>4. Na caixa, responda o comentário. Se a pessoa deixar o WhatsApp, a campanha daqui segue.</li>
          </ol>
          <Button asChild className="mt-4" variant="outline" data-testid="campanha-ir-instagram">
            <Link href="/app/instagram">Abrir Instagram</Link>
          </Button>
        </AppCard>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="campanhas-resumo">
        {FAIXAS.map((c) => (
          <button
            key={c.id}
            type="button"
            data-testid={`campanha-faixa-${c.id}`}
            aria-pressed={faixa === c.id}
            onClick={() => setFaixa((atual) => (atual === c.id ? null : c.id))}
            className={`rounded-2xl px-4 py-4 text-left text-white shadow-md ${faixa === c.id ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--color-bg)]" : ""}`}
            style={{ background: COR_FAIXA[c.id] }}
          >
            <p className="text-3xl font-bold tabular-nums leading-none">{contagem(c.id)}</p>
            <p className="mt-2 text-sm font-semibold !text-white">{c.titulo}</p>
            <p className="mt-1 text-xs !text-white/85">{c.ajuda}</p>
          </button>
        ))}
      </div>

      {items.length >= 2 ? (
        <p className="text-xs text-[var(--color-text-muted)]" data-testid="campanhas-comparar-ajuda">
          Marque duas campanhas para ver envio, resposta, ganho e receita lado a
          lado.
        </p>
      ) : null}

      {par.length === 2 && par[0]?.metricas && par[1]?.metricas ? (
        <CompararCampanhas
          nomeA={par[0].name}
          nomeB={par[1].name}
          a={par[0].metricas}
          b={par[1].metricas}
        />
      ) : null}

      <div className="hidden px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] md:grid md:grid-cols-[1.4fr_0.8fr_0.8fr_0.6fr_1fr_auto] md:gap-3">
        <span>Nome</span>
        <span>Canal</span>
        <span>Ritmo</span>
        <span>Enviadas</span>
        <span>Pausa</span>
        <span className="sr-only">Ações</span>
      </div>
      <ul className="space-y-2 md:space-y-0" data-testid="campanhas-lista">
        {visiveis.length === 0 ? (
          <li>
            <EmptyState
              icon={Megaphone}
              tone="violet"
              titulo={faixa ? "Nada nesta faixa" : "Nenhuma campanha ainda"}
              frase={
                faixa
                  ? "Troque o cartão ou clique de novo nele para ver todas."
                  : "Escolha o objetivo, o público e o conteúdo — com preview antes de enviar."
              }
              acao={
                podeEnviar ? (
                  <Button asChild data-testid="campanha-nova-empty">
                    <Link href="/app/campanhas/nova">+ Criar campanha</Link>
                  </Button>
                ) : undefined
              }
            />
          </li>
        ) : (
          visiveis.map((c) => {
            const settings = lerSettings(c.settings);
            const vis = statusVisual(c.status, settings);
            const canal =
              settings.channels === "ambos"
                ? "WhatsApp + e-mail"
                : settings.channels === "email"
                  ? "E-mail"
                  : "WhatsApp";
            const m = c.metricas;
            return (
              <li key={c.id} data-status={vis === "preparing" ? "preparing" : c.status}>
                <div className="flex items-stretch gap-2">
                  <Link
                    href={`/app/campanhas/${c.id}`}
                    data-testid={`campanha-abrir-${c.id}`}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <AppCard hover className="grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_0.8fr_0.8fr_0.6fr_1fr] md:items-center md:gap-3">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {c.name}
                      </p>
                      <p className="text-sm text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Canal · </span>
                        {canal}
                      </p>
                      <p className="text-sm text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Ritmo · </span>
                        {rotuloStatusCampanha(vis)}
                      </p>
                      <p className="text-sm tabular-nums text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Enviadas · </span>
                        {m?.enviadas ?? 0}
                      </p>
                      <p className="truncate text-sm text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Pausa · </span>
                        {settings.pausa_motivo ?? "—"}
                      </p>
                    </AppCard>
                  </Link>
                  {items.length >= 2 ? (
                    <Button
                      size="sm"
                      variant={escolhidas.includes(c.id) ? "default" : "outline"}
                      className="self-center"
                      data-testid={`campanha-comparar-${c.id}`}
                      onClick={() => marcarParaComparar(c.id)}
                    >
                      {escolhidas.includes(c.id) ? "Nesta comparação" : "Comparar"}
                    </Button>
                  ) : null}
                  {podeEnviar &&
                  (c.status === "running" || c.status === "scheduled" || vis === "preparing") ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="self-center"
                      data-testid={`campanha-cancelar-${c.id}`}
                      onClick={() => cancelar.mutate(c.id)}
                    >
                      Cancelar
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}


"use client";

import { InstagramLogo, PaperPlaneTilt, WhatsappLogo } from "@/lib/ui/icons";
import type { FaceDaConversa } from "@/lib/channels/face-da-conversa";

const OPCOES: {
  face: FaceDaConversa;
  rotulo: string;
  vazio: string;
  Icone: typeof WhatsappLogo;
  ativo: string;
}[] = [
  {
    face: "whatsapp",
    rotulo: "WhatsApp",
    vazio: "Nenhuma conversa de WhatsApp nesta lista.",
    Icone: WhatsappLogo,
    ativo: "border-[#128C7E] bg-[#128C7E] text-white",
  },
  {
    face: "direct",
    rotulo: "Direct",
    vazio: "Nenhuma conversa de Direct nesta lista.",
    Icone: PaperPlaneTilt,
    ativo: "border-[#1677ff] bg-[#1677ff] text-white",
  },
  {
    face: "instagram",
    rotulo: "Comentário",
    vazio: "Nenhum comentário de post nesta lista.",
    Icone: InstagramLogo,
    ativo: "border-[#6d28d9] bg-[#6d28d9] text-white",
  },
];

export function textoDaFaceVazia(face: FaceDaConversa): string {
  return OPCOES.find((o) => o.face === face)?.vazio ?? "Nenhuma conversa neste tipo.";
}

/** Os três tipos filtram a lista. Toque de novo volta a mostrar todas. */
export function LegendaDoCanal({
  ativa,
  contagem,
  onEscolher,
}: {
  ativa: FaceDaConversa | null;
  contagem: Record<FaceDaConversa, number>;
  onEscolher: (face: FaceDaConversa | null) => void;
}) {
  return (
    <div
      className="flex flex-wrap gap-1.5 border-b border-[var(--color-border)] px-3 py-2"
      data-testid="legenda-do-canal"
      role="group"
      aria-label="Filtrar por tipo de mensagem"
    >
      {OPCOES.map((opcao) => {
        const ligado = ativa === opcao.face;
        const Icone = opcao.Icone;
        return (
          <button
            key={opcao.face}
            type="button"
            aria-pressed={ligado}
            data-testid={`filtro-face-${opcao.face}`}
            onClick={() => onEscolher(ligado ? null : opcao.face)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium ${
              ligado
                ? opcao.ativo
                : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
            }`}
          >
            <Icone size={14} weight="fill" aria-hidden />
            {opcao.rotulo}
            <span className={ligado ? "opacity-90" : "text-muted-foreground"}>{contagem[opcao.face]}</span>
          </button>
        );
      })}
    </div>
  );
}

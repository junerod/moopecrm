import { InstagramLogo, PaperPlaneTilt, WhatsappLogo } from "@/lib/ui/icons";
import { rotuloDaFace, type FaceDaConversa } from "@/lib/channels/face-da-conversa";
import { cn } from "@/lib/utils";

const ICONE: Record<FaceDaConversa, typeof WhatsappLogo> = {
  whatsapp: WhatsappLogo,
  direct: PaperPlaneTilt,
  instagram: InstagramLogo,
};

const COR: Record<FaceDaConversa, string> = {
  whatsapp: "text-[var(--color-success-fg)]",
  direct: "text-[var(--moope-primary)]",
  instagram: "text-[var(--color-ai-fg)]",
};

/** Cantinho da foto. Sempre visível: a origem não pode depender de haver dois números. */
export function MarcaNaFoto({ face }: { face: FaceDaConversa }) {
  const Icone = ICONE[face];
  const rotulo = rotuloDaFace(face);
  return (
    <span
      className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-background bg-background"
      title={`Veio do ${rotulo}`}
      data-testid="marca-do-canal"
      data-face={face}
    >
      <Icone size={11} weight="fill" className={COR[face]} aria-hidden />
      <span className="sr-only">{rotulo}</span>
    </span>
  );
}

export function ChipDoCanal({
  face,
  detalhe,
}: {
  face: FaceDaConversa;
  detalhe?: string | null;
}) {
  const Icone = ICONE[face];
  const rotulo = rotuloDaFace(face);
  const titulo = detalhe ? `Entrou pelo ${rotulo} · ${detalhe}` : `Entrou pelo ${rotulo}`;
  return (
    <span
      className="inline-flex h-5 items-center gap-1 rounded-full border border-border px-1.5 text-[10px] text-muted-foreground"
      data-testid="lista-canal-especie"
      title={titulo}
    >
      <Icone size={11} weight="fill" className={cn(COR[face])} aria-hidden />
      {rotulo}
      {detalhe ? (
        <>
          {" · "}
          <span>{detalhe}</span>
        </>
      ) : null}
    </span>
  );
}

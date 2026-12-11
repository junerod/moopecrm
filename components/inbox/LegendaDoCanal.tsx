import { InstagramLogo, PaperPlaneTilt, WhatsappLogo } from "@/lib/ui/icons";

/** Uma linha, sempre visível: a origem não pode depender de a pessoa adivinhar o ícone. */
export function LegendaDoCanal() {
  return (
    <p
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--color-border)] px-3 py-1.5 text-[11px] text-muted-foreground"
      data-testid="legenda-do-canal"
    >
      <span className="inline-flex items-center gap-1">
        <WhatsappLogo size={12} weight="fill" className="text-[var(--color-success-fg)]" aria-hidden />
        WhatsApp
      </span>
      <span className="inline-flex items-center gap-1">
        <PaperPlaneTilt size={12} weight="fill" className="text-[var(--moope-primary)]" aria-hidden />
        Direct
      </span>
      <span className="inline-flex items-center gap-1">
        <InstagramLogo size={12} weight="fill" className="text-[var(--color-ai-fg)]" aria-hidden />
        comentário no post
      </span>
    </p>
  );
}

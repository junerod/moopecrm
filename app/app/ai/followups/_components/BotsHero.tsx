/**
 * Cabeçalho da tela Bots — fala a língua de quem atende no WhatsApp.
 * Menu e Recados ficam separados porque misturar os dois vira "fluxo" que
 * ninguém acha.
 */
import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";

export function BotsHero() {
  return (
    <header data-testid="bots-hero">
      <div className="rounded-2xl bg-[var(--faixa)] px-5 py-4 ring-1 ring-white/15">
        <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight !text-white sm:text-2xl">
          <span>Bots / Fluxo WhatsApp</span>
          <AjudaPadrao id="bots" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-snug !text-white/80">
          Escolha uma porta. Cada uma abre só a sua área.
        </p>
      </div>
    </header>
  );
}

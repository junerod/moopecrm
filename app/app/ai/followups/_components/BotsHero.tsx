/**
 * Cabeçalho da tela Bots — fala a língua de quem atende no WhatsApp.
 * Menu e Recados ficam separados porque misturar os dois vira "fluxo" que
 * ninguém acha.
 */
import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { ChatCircle, Clock, Robot } from "@/lib/ui/icons";

export function BotsHero() {
  return (
    <header className="flex flex-col gap-4" data-testid="bots-hero">
      <div className="rounded-2xl bg-[#0b1f3a] px-5 py-5 ring-1 ring-white/15">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight !text-white">
          <span>Bots / Fluxo WhatsApp</span>
          <AjudaPadrao id="bots" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed !text-white/80">
          O menu 1, 2, 3 e os recados automáticos. Ligado responde. Pausado existe e não fala.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
            <li className="flex gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/80 p-3.5 backdrop-blur-sm">
              <AppIcon icon={Robot} tone="cyan" size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--color-text)]">Primeiro atendimento</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-muted)]">
                  O menu da primeira mensagem. Os atalhos abaixo criam esse bot já desenhado.
                </p>
              </div>
            </li>
            <li className="flex gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/80 p-3.5 backdrop-blur-sm">
              <AppIcon icon={Clock} tone="amber" size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--color-text)]">Recados</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-muted)]">
                  Mensagem sozinha se o cliente sumir ou mudar de etapa no funil.
                </p>
              </div>
            </li>
            <li className="flex gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/80 p-3.5 backdrop-blur-sm">
              <AppIcon icon={ChatCircle} tone="violet" size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--color-text)]">Assistente</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-muted)]">
                  No quadro, o bloco violeta escolhe um assistente publicado. Os blocos
                  da Moope trazem cliente, valores, boleto, contrato ou investidor.
                </p>
              </div>
            </li>
      </ul>
    </header>
  );
}

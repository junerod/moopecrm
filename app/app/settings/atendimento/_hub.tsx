import Link from "next/link";

import { Card } from "@/components/ui/card";
import {
  ArrowsClockwise,
  BookOpen,
  ChatCircle,
  ListChecks,
  Sparkle,
  UsersThree,
} from "@/lib/ui/icons";

import { PORTAS_DO_ATENDIMENTO, type IdDaPorta } from "./_portas";

const ICONE: Record<IdDaPorta, typeof UsersThree> = {
  "quem-recebe": UsersThree,
  ia: Sparkle,
  "proximo-passo": ListChecks,
  caixa: ArrowsClockwise,
  ajuda: BookOpen,
};

export function HubDoAtendimento({
  resumo,
  isAdmin,
}: {
  resumo: { fila: string; ia: string; sdr: string };
  isAdmin: boolean;
}) {
  const estadoDaPorta: Partial<Record<IdDaPorta, string>> = {
    "quem-recebe": resumo.fila,
    ia: resumo.ia,
    "proximo-passo": resumo.sdr,
  };

  return (
    <div className="flex flex-col gap-6" data-testid="hub-atendimento">
      <div className="max-w-3xl rounded-xl border border-border bg-muted/30 p-4">
        <p className="text-sm font-medium">Como usar esta área</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Escolha a porta do assunto. Cada tela trata de uma coisa só.</li>
          <li>Leia o quadro verde e o quadro cinza antes de mudar.</li>
          <li>O ponto de interrogação ao lado do título explica o passo a passo.</li>
        </ol>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {PORTAS_DO_ATENDIMENTO.filter((p) => !("soAdmin" in p && p.soAdmin) || isAdmin).map((porta) => {
          const Icone = ICONE[porta.id];
          const agora = estadoDaPorta[porta.id];
          return (
            <Link
              key={porta.id}
              href={porta.href}
              data-testid={`porta-${porta.id}`}
              className="block"
            >
              <Card className="flex h-full gap-3 p-5 transition-colors hover:border-primary/50 hover:bg-muted/20">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icone size={20} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{porta.titulo}</span>
                  {agora ? (
                    <span className="mt-1 inline-flex rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      Agora: {agora}
                    </span>
                  ) : null}
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                    {porta.texto}
                  </span>
                  <span className="mt-2 flex items-center gap-1 text-xs font-medium text-primary">
                    <ChatCircle size={14} aria-hidden />
                    {porta.oQueFazer}
                  </span>
                </span>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

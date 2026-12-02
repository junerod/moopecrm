"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import type { Marcador } from "@/lib/messaging/formato-whatsapp";
import { Code, TextB, TextItalic, TextStrikethrough } from "@/lib/ui/icons";

const BOTOES: {
  marcador: Marcador;
  rotulo: string;
  dica: string;
  Icone: typeof TextB;
}[] = [
  { marcador: "*", rotulo: "Negrito", dica: "Negrito — *texto* · Ctrl+B", Icone: TextB },
  { marcador: "_", rotulo: "Itálico", dica: "Itálico — _texto_ · Ctrl+I", Icone: TextItalic },
  { marcador: "~", rotulo: "Tachado", dica: "Tachado — ~texto~", Icone: TextStrikethrough },
  { marcador: "```", rotulo: "Monoespaçado", dica: "Monoespaçado — ```texto```", Icone: Code },
];

/**
 * Os quatro formatos que o WhatsApp aceita no texto. O clique escreve o
 * marcador em volta da seleção; a prévia e a bolha é que pintam.
 */
export function BarraDeFormatacao({
  disabled,
  onAplicar,
}: {
  disabled?: boolean;
  onAplicar: (marcador: Marcador) => void;
}) {
  const t = useT();
  return (
    <div className="flex items-center" role="group" aria-label={t("Formatação")}>
      {BOTOES.map(({ marcador, rotulo, dica, Icone }) => (
        <Button
          key={marcador}
          type="button"
          size="icon"
          variant="ghost"
          className="h-9 w-9 shrink-0"
          aria-label={t(rotulo)}
          title={t(dica)}
          disabled={disabled}
          // O clique no botão tiraria o foco do campo e a seleção sumiria
          // antes do onClick ler o trecho. Segurar o foco deixa o formato
          // cair em cima do que estava marcado.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onAplicar(marcador)}
        >
          <Icone size={18} weight="regular" aria-hidden />
        </Button>
      ))}
    </div>
  );
}

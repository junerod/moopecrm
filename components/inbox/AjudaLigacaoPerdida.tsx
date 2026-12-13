"use client";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import {
  PASSOS_AJUDA_LIGACAO,
  TEXTO_AJUDA_LIGACAO,
  TITULO_AJUDA_LIGACAO,
} from "@/lib/inbox/ligacao-perdida-ajuda";

/** O ? da aba Ligações. Sem envio e sem capítulo do manual. */
export function AjudaLigacaoPerdida() {
  return (
    <AjudaDaTela
      testid="ajuda-ligacoes"
      titulo={TITULO_AJUDA_LIGACAO}
      texto={TEXTO_AJUDA_LIGACAO}
      passos={PASSOS_AJUDA_LIGACAO}
    />
  );
}

import Link from "next/link";

import { Card } from "@/components/ui/card";
import {
  CAMINHO_DA_AJUDA_PUBLICA,
  PDF_DA_AJUDA_PUBLICA,
  SECOES_DA_AJUDA,
  VISUAL_DA_SECAO,
} from "@/lib/ajuda/atendimento";

import { CascaDoAtendimento } from "../_casca";
import { carregarAtendimento } from "../_guarda";
import { PORTAS_DO_ATENDIMENTO } from "../_portas";

export const dynamic = "force-dynamic";

export default async function AjudaDoAtendimentoPage() {
  const estado = await carregarAtendimento();
  const portas = PORTAS_DO_ATENDIMENTO.filter(
    (p) => p.id !== "ajuda" && (!("soAdmin" in p && p.soAdmin) || estado.isAdmin),
  );

  return (
    <CascaDoAtendimento
      ajuda="atendimento-ajuda"
      titulo="Ajuda do atendimento"
      descricao="Cada porta desta área, em linguagem simples. Abra a que você precisa ajustar."
      faz="Explica o que cada tela muda no dia a dia, e o que continua igual."
      naoFaz="Esta tela não salva configuração. Para mudar algo, volte e abra a porta do assunto."
    >
      <div className="flex max-w-3xl flex-col gap-4" data-testid="ajuda-atendimento">
        {SECOES_DA_AJUDA.map((secao) => {
          const visual = VISUAL_DA_SECAO[secao.id]!;
          return (
            <Card key={secao.id} className="overflow-hidden p-0">
              <div className="flex items-center gap-3 px-5 py-3" style={{ backgroundColor: visual.fundo }}>
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: visual.cor }}
                >
                  {visual.icone}
                </span>
                <h2 className="text-base font-semibold">{secao.titulo}</h2>
              </div>
              <div className="space-y-2 px-5 py-4">
                <p className="text-sm leading-relaxed text-muted-foreground">{secao.resumo}</p>
                <ol className="space-y-1.5 text-sm">
                  {secao.passos.map((passo, i) => (
                    <li key={passo} className="flex gap-2">
                      <span
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: visual.cor }}
                      >
                        {i + 1}
                      </span>
                      <span>{passo}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          );
        })}

        <div className="flex flex-wrap gap-2">
          {portas.map((porta) => (
            <Link
              key={porta.id}
              href={porta.href}
              className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              {porta.titulo}
            </Link>
          ))}
          <Link
            href={CAMINHO_DA_AJUDA_PUBLICA}
            className="rounded-full bg-primary px-3 py-1.5 text-sm text-primary-foreground"
            data-testid="ajuda-publica-atendimento"
          >
            Abrir a ajuda pública
          </Link>
          <a
            href={PDF_DA_AJUDA_PUBLICA}
            className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            Baixar o PDF
          </a>
        </div>
      </div>
    </CascaDoAtendimento>
  );
}

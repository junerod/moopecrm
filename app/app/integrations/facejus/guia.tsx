"use client";

import Link from "next/link";

import {
  CAMINHO_DO_ESCRITORIO,
  CHAVES,
  COLUNAS,
  ESCRITA,
  ETAPAS,
  IA_COM_MODELO,
  IA_NAO_RECEBE,
  IA_RECEBE,
  IA_SEM_MODELO,
  LEITURA,
  NAO_VIAJA,
  PESSOA,
  PROCESSO,
  VOLTA,
} from "@/lib/ajuda/escritorio";

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border border-border bg-background p-4">
      <h2 className="text-sm font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

function Lista({ itens }: { itens: readonly string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-muted-foreground">
      {itens.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function GuiaDoEscritorio() {
  return (
    <div className="space-y-4" data-testid="guia-do-escritorio">
      <p className="text-sm leading-relaxed text-muted-foreground">
        O escritório continua dono do cliente e do processo. O CRM é o atendimento.
        O mesmo texto, para quem vai colar a chave, está em{" "}
        <Link href={CAMINHO_DO_ESCRITORIO} className="underline">
          página pública
        </Link>
        .
      </p>

      <Bloco titulo="As três chaves">
        <ul className="space-y-2 text-sm">
          {CHAVES.map((chave) => (
            <li key={chave.prefixo}>
              <span className="font-medium">{chave.nome}</span>
              <span className="text-muted-foreground"> · começa com {chave.prefixo}. {chave.uso}</span>
            </li>
          ))}
        </ul>
      </Bloco>

      <Bloco titulo="O que o escritório manda">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cliente</p>
        <Lista itens={PESSOA} />
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Processo</p>
        <Lista itens={PROCESSO} />
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Colunas do funil Processos</p>
        <Lista itens={COLUNAS} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-1 pr-3 font-medium">No escritório</th>
                <th className="py-1 font-medium">Coluna no CRM</th>
              </tr>
            </thead>
            <tbody>
              {ETAPAS.map(([de, para]) => (
                <tr key={de} className="border-t border-border">
                  <td className="py-1 pr-3">{de}</td>
                  <td className="py-1 text-muted-foreground">{para}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Lista itens={NAO_VIAJA} />
      </Bloco>

      <Bloco titulo="O que volta para o escritório">
        <ul className="space-y-2 text-sm">
          {VOLTA.map((item) => (
            <li key={item.aviso}>
              <span className="font-medium">{item.aviso}.</span>{" "}
              <span className="text-muted-foreground">{item.efeito}</span>
            </li>
          ))}
        </ul>
      </Bloco>

      <Bloco titulo="O que o escritório lê daqui">
        <div className="grid gap-3 sm:grid-cols-2">
          {LEITURA.map((bloco) => (
            <div key={bloco.titulo}>
              <p className="text-sm font-medium">{bloco.titulo}</p>
              <Lista itens={bloco.itens} />
            </div>
          ))}
        </div>
        <p className="text-sm font-medium">O que ele pode gravar, com o token que tem permissão de mexer</p>
        <Lista itens={ESCRITA} />
      </Bloco>

      <Bloco titulo="O que a inteligência do WhatsApp recebe">
        <Lista itens={IA_RECEBE} />
        <p className="text-sm font-medium">Responde sem chamar o modelo</p>
        <ul className="space-y-2 text-sm">
          {IA_SEM_MODELO.map((item) => (
            <li key={item.pergunta}>
              <span className="font-medium">{item.pergunta}</span>
              <span className="block text-muted-foreground">{item.resposta}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm font-medium">Aí o modelo escreve, com ordem de não inventar</p>
        <Lista itens={IA_COM_MODELO} />
        <p className="text-sm font-medium">Não entra no texto da inteligência</p>
        <Lista itens={IA_NAO_RECEBE} />
      </Bloco>
    </div>
  );
}

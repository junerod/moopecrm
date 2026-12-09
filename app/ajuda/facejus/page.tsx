import type { Metadata } from "next";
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
  ROTULO_DO_ESCRITORIO,
  VOLTA,
} from "@/lib/ajuda/escritorio";
import { CAMINHO_DO_TUTORIAL } from "@/lib/ajuda/modo-misto";

export const metadata: Metadata = {
  title: ROTULO_DO_ESCRITORIO,
  description:
    "O que o sistema do escritório manda para o CRM, o que a equipe vê, e o que a inteligência do WhatsApp pode usar.",
  alternates: { canonical: CAMINHO_DO_ESCRITORIO },
};

export default function ManualDoEscritorioPage() {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#172033]">
      <header className="bg-[#1e3a5f] text-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <p className="text-sm font-semibold tracking-wide">Manual · escritório e atendimento</p>
          <div className="flex gap-2">
            <Link href="/comercial" className="rounded-full border border-white/30 px-3 py-1.5 text-xs font-medium">
              Página comercial
            </Link>
            <Link href={CAMINHO_DO_TUTORIAL} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1e3a5f]">
              Como responde
            </Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-5xl px-5 pb-14 pt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">Para quem liga os dois sistemas</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{ROTULO_DO_ESCRITORIO}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">
            No produto, esse sistema é o FaceJus. Ele continua dono do cliente e do processo. O CRM é o atendimento.
            A inteligência do WhatsApp só recebe o pedaço pequeno do cadastro que a triagem já consultou.
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-12 px-5 py-12">
        <section>
          <h2 className="text-2xl font-bold">Três peças para ligar</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {CHAVES.map((chave) => (
              <article key={chave.nome} className="rounded-3xl border border-sky-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{chave.prefixo}</p>
                <h3 className="mt-2 text-lg font-bold">{chave.nome}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{chave.uso}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            O menu do escritório abre o CRM por 90 segundos, no mesmo e-mail, se a pessoa já for da empresa.
            Não cria usuário e não embute a tela dentro da outra.
          </p>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Lista titulo="O que sai de um cliente" itens={PESSOA} cor="bg-emerald-50 border-emerald-200" />
          <Lista titulo="O que sai de um processo" itens={PROCESSO} cor="bg-amber-50 border-amber-200" />
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold">Como a fase vira coluna</h2>
          <p className="mt-2 text-sm text-slate-600">
            As colunas do funil Processos são estas: {COLUNAS.join(", ")}.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="border-b text-slate-500">
                  <th className="py-2 pr-4 font-medium">No escritório</th>
                  <th className="py-2 font-medium">No funil</th>
                </tr>
              </thead>
              <tbody>
                {ETAPAS.map(([de, para]) => (
                  <tr key={de} className="border-b border-slate-100">
                    <td className="py-2 pr-4">{de}</td>
                    <td className="py-2 font-medium">{para}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
          <h2 className="text-2xl font-bold">O que não viaja</h2>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed">
            {NAO_VIAJA.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-bold">O que o CRM manda de volta</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {VOLTA.map((item) => (
              <article key={item.aviso} className="rounded-3xl bg-[#1e3a5f] p-5 text-white">
                <h3 className="text-lg font-bold">{item.aviso}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{item.efeito}</p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold">O que a equipe vê, sem a inteligência</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            O token que começa com dsk_ traz estes campos para a tela do escritório. A inteligência do WhatsApp não lê esta lista.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {LEITURA.map((bloco) => (
              <article key={bloco.titulo} className="rounded-3xl border border-slate-200 bg-white p-5">
                <h3 className="font-bold">{bloco.titulo}</h3>
                <ul className="mt-3 space-y-1 text-sm text-slate-700">
                  {bloco.itens.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold">O que a equipe pode mudar no quadro</h2>
          <p className="mt-2 text-sm text-slate-600">
            Só com a permissão de mexer. A chave que abre o CRM não arrasta card. Cada mudança fica na timeline e no registro.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {ESCRITA.map((item) => (
              <li key={item} className="rounded-2xl bg-sky-50 px-4 py-3 text-sm font-medium">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-emerald-300 bg-emerald-50 p-6">
          <h2 className="text-2xl font-bold">O que vai para a inteligência</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed">
            Esta é a triagem do WhatsApp do escritório. Ela acolhe e encaminha. Não dá parecer.
          </p>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed">
            {IA_RECEBE.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {IA_SEM_MODELO.map((item) => (
              <article key={item.pergunta} className="rounded-3xl bg-white p-4">
                <p className="text-sm font-semibold text-emerald-800">“{item.pergunta}”</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{item.resposta}</p>
              </article>
            ))}
          </div>
          <h3 className="mt-6 font-bold">Aí a inteligência escreve</h3>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {IA_COM_MODELO.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed">
            A ordem no texto é explícita: não inventar etapa, documento, data, local, prazo, valor nem número de processo.
            Quem pede uma pessoa, ou um caso urgente, a conversa passa para o time.
          </p>
        </section>

        <section className="rounded-3xl border border-slate-300 bg-white p-6">
          <h2 className="text-2xl font-bold">O que não entra na inteligência</h2>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-slate-700">
            {IA_NAO_RECEBE.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

function Lista({ titulo, itens, cor }: { titulo: string; itens: readonly string[]; cor: string }) {
  return (
    <article className={`rounded-3xl border p-6 ${cor}`}>
      <h2 className="text-xl font-bold">{titulo}</h2>
      <ul className="mt-4 space-y-2 text-sm leading-relaxed">
        {itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  );
}

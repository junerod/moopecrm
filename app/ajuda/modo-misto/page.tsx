import type { Metadata } from "next";
import Link from "next/link";

import {
  CAMINHOS,
  CAMINHO_DO_TUTORIAL,
  EXEMPLO_DE_GASTO,
  PASSOS,
  PDF_DO_TUTORIAL,
  ROTULO_DA_PAGINA,
} from "@/lib/ajuda/modo-misto";

export const metadata: Metadata = {
  title: ROTULO_DA_PAGINA,
  description:
    "Tutorial do modo misto: a gestão responde o fato que já fechou e a inteligência escreve o resto, com o resultado na mão.",
  alternates: { canonical: CAMINHO_DO_TUTORIAL },
};

const COR: Record<string, string> = {
  emerald: "border-emerald-300 bg-emerald-50 text-emerald-950",
  amber: "border-amber-300 bg-amber-50 text-amber-950",
  sky: "border-sky-300 bg-sky-50 text-sky-950",
};

export default function TutorialModoMistoPage() {
  return (
    <div className="min-h-screen bg-[#f6f3ee] text-[#1c1917]">
      <header className="bg-[#1f3d36] text-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <p className="text-sm font-semibold tracking-wide">Tutorial · atendimento no WhatsApp</p>
          <div className="flex gap-2">
            <Link href="/comercial" className="rounded-full border border-white/30 px-3 py-1.5 text-xs font-medium">
              Página comercial
            </Link>
            <a href={PDF_DO_TUTORIAL} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1f3d36]">
              Baixar PDF
            </a>
          </div>
        </div>
        <div className="mx-auto grid w-full max-w-5xl gap-8 px-5 pb-14 pt-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">Para quem opera no dia a dia</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">{ROTULO_DA_PAGINA}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">
              A inteligência continua ligada. Quando a gestão já tem o fato inteiro, a frase sai direto.
              Quando não tem, a inteligência escreve usando o que a gestão acabou de devolver.
            </p>
          </div>
          <TelaDoInterruptor />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-14 px-5 py-12">
        <section>
          <h2 className="text-2xl font-bold">Três jeitos de uma mensagem cair</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600">
            Ninguém fica sem resposta porque o modo misto está ligado. O que muda é quem escreve a frase.
          </p>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {CAMINHOS.map((caminho) => (
              <article key={caminho.titulo} className={`rounded-3xl border p-5 ${COR[caminho.cor]}`}>
                <h3 className="text-lg font-bold">{caminho.titulo}</h3>
                <Telefone cliente={caminho.exemplo} resposta={caminho.resposta} />
                <p className="mt-3 text-sm leading-relaxed">{caminho.nota}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-6 rounded-3xl bg-white p-6 shadow-sm lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">O que a pessoa pode ouvir sem a inteligência</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-stone-700">
              <li>Carro com dia escrito, preço, lugares e data de volta, quando a gestão devolveu o número.</li>
              <li>Boleto e PIX, só com link que começa com https e telefone que já está no cadastro.</li>
              <li>Contrato, documentos e valor em aberto, do mesmo cadastro. Sem inventar desconto, caução nem total.</li>
              <li>Hoje, amanhã, depois de amanhã e semana que vem. O dia escrito em número ganha da palavra.</li>
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold">O que continua com a inteligência</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-stone-700">
              <li>Oi, sim, obrigado e conversa sem um fato fechado.</li>
              <li>Endereço, retirada, troca, socorro e multa.</li>
              <li>Telefone que a gestão não achou, ou PIX sem link.</li>
              <li>O bloco desenhado no bot. Ele já manda a frase pronta e não olha este interruptor.</li>
            </ul>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Como ligar, em quatro toques</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {PASSOS.map((passo) => (
              <li key={passo.n} className="rounded-3xl bg-white p-5 shadow-sm">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1f3d36] text-sm font-bold text-white">
                  {passo.n}
                </span>
                <h3 className="mt-3 font-bold">{passo.titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-3xl bg-[#1f3d36] p-6 text-white sm:p-8">
          <h2 className="text-2xl font-bold">Quanto isso pode gastar a menos</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/80">
            Exemplo medido em {EXEMPLO_DE_GASTO.dias} dias de uma locadora. Não é promessa e não vale
            para toda empresa: muda conforme as perguntas que chegam. Dólar ilustrativo de{" "}
            {EXEMPLO_DE_GASTO.cotacaoQuando}, R$ {EXEMPLO_DE_GASTO.cotacaoReais.toFixed(2).replace(".", ",")}.
            O dólar muda. Quem decide é a conta da inteligência, não esta tabela.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="text-emerald-200">
                <tr>
                  <th className="py-2 font-medium">Situação</th>
                  <th className="py-2 font-medium">14 dias</th>
                  <th className="py-2 font-medium">Em reais, ilustrativo</th>
                </tr>
              </thead>
              <tbody>
                {EXEMPLO_DE_GASTO.linhas.map((linha) => (
                  <tr key={linha.nome} className="border-t border-white/15">
                    <td className="py-3 pr-4">{linha.nome}</td>
                    <td className="py-3">US$ {linha.dolar}</td>
                    <td className="py-3">R$ {linha.reais.toLocaleString("pt-BR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            No ritmo de 30 dias, os mesmos cinco patamares ficam em US${" "}
            {EXEMPLO_DE_GASTO.trintaDias.join(", US$ ")}. O piso é o que já fecha com data escrita.
            O teto só acontece se boleto, contrato e documento também saírem da gestão.
          </p>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-6">
          <h2 className="text-2xl font-bold">No escritório, a mesma ideia</h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">
            A triagem do WhatsApp consulta o cadastro antes de chamar a inteligência. Se a pessoa
            pergunta só a etapa, os documentos que ainda faltam ou o horário da reunião já marcada,
            a frase sai do cadastro. Pergunta aberta, prazo e qualquer assunto jurídico continuam
            com a inteligência, já com esses fatos na mão, sem inventar data nem documento.
          </p>
        </section>
      </main>
    </div>
  );
}

function TelaDoInterruptor() {
  return (
    <div className="rounded-3xl bg-white p-4 text-[#1c1917] shadow-xl" aria-hidden="true">
      <div className="rounded-2xl border border-stone-200 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Conexão da gestão</p>
        <p className="mt-2 text-sm font-semibold">Modo misto: a gestão responde o que fechou</p>
        <p className="mt-2 text-xs leading-relaxed text-stone-600">
          Ligado, o fato fechado sai na hora. O que não fechou a inteligência escreve, sem consultar de novo.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <span className="relative h-6 w-11 rounded-full bg-emerald-600">
            <span className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-white" />
          </span>
          <span className="text-xs font-medium text-emerald-800">Inteligência ligada</span>
        </div>
      </div>
    </div>
  );
}

function Telefone({ cliente, resposta }: { cliente: string; resposta: string }) {
  return (
    <div className="mt-4 rounded-2xl bg-white/80 p-3 text-xs leading-relaxed">
      <p className="rounded-2xl rounded-tl-sm bg-stone-200 px-3 py-2">{cliente}</p>
      <p className="mt-2 rounded-2xl rounded-tr-sm bg-[#1f3d36] px-3 py-2 text-white">{resposta}</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Kanban,
  MessageCircle,
  Phone,
  UserPlus,
  Users,
} from "lucide-react";

import { VitrineMoopePublica } from "@/components/comercial/VitrineMoopePublica";
import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";
import { CAMINHO_DO_TUTORIAL } from "@/lib/ajuda/modo-misto";
import { EMAIL_FLUXO_COMERCIAL, LINHA_COMERCIAL_MOOPE } from "@/lib/assessor/config";
import { marcaDaSaida } from "@/lib/branding/saida";

export const metadata: Metadata = {
  title: "Conheça",
  description:
    "CRM no WhatsApp ligado à Moope: a resposta sai da frota, do contrato e do boleto que a gestão já tem. A conta abre com a operação — não há cadastro gratuito.",
};

const CAMINHO = [
  {
    icone: MessageCircle,
    titulo: "Chega no WhatsApp",
    texto: "A primeira mensagem é o começo da venda, não um recado perdido no celular.",
  },
  {
    icone: UserPlus,
    titulo: "Vira cliente novo",
    texto: "Nome, número e a conversa abrem juntos. O time vê quem acabou de chegar.",
  },
  {
    icone: Kanban,
    titulo: "Entra no funil",
    texto: "Cada pessoa numa etapa. Dá para ver quem esfriou e quem está perto de fechar.",
  },
  {
    icone: Users,
    titulo: "Alguém assume",
    texto: "O próximo passo fica escrito: quem responde agora, o time ou o atendimento.",
  },
] as const;

const OFERTAS = [
  {
    icone: MessageCircle,
    titulo: "A caixa não espera o fim do dia",
    texto:
      "WhatsApp, histórico e quem está cuidando da conversa no mesmo lugar. Cliente novo aparece na hora, não quando alguém lembrar de olhar o celular.",
  },
  {
    icone: Kanban,
    titulo: "O funil mostra a venda andando",
    texto:
      "Lead sem resposta, conversa parada, etapa que não sai do lugar. O quadro deixa isso visível — para o time e para quem acompanha a operação.",
  },
  {
    icone: Phone,
    titulo: "A conta nasce com a operação",
    texto:
      "Antes de abrir o acesso, a gente desenha o que o time fala, quando passa para uma pessoa e onde o atendimento entra. Não é entregar login e sumir.",
  },
] as const;

const PASSOS = [
  {
    titulo: "Você conta como vende hoje",
    texto: "WhatsApp ou e-mail. O que a empresa vende, quem atende e onde a conversa se perde.",
  },
  {
    titulo: "A gente monta o CRM em cima disso",
    texto: "Caixa, funil e o roteiro do atendimento. Sem plano grátis e sem a pessoa se cadastrar sozinha.",
  },
  {
    titulo: "O administrador abre a porta",
    texto: "Convida o time. Cada pessoa cria a senha no convite e entra.",
  },
] as const;

const CONVERSAS = [
  {
    nome: "Marina",
    quando: "agora",
    texto: "Oi, vi o anúncio. Ainda tem para esta semana?",
    novo: true,
  },
  {
    nome: "Carlos",
    quando: "14 min",
    texto: "Pode me mandar a proposta de novo?",
    novo: false,
  },
  {
    nome: "Oficina Centro",
    quando: "ontem",
    texto: "Somos seis. Qual o valor para a frota?",
    novo: false,
  },
] as const;

const FUNIL = [
  { etapa: "Novo", n: "3", ativo: true },
  { etapa: "Em conversa", n: "5", ativo: false },
  { etapa: "Proposta", n: "2", ativo: false },
  { etapa: "Fechou", n: "1", ativo: false },
] as const;

export default async function ComercialPage() {
  const marca = await marcaDaSaida(null);
  const whatsapp = `https://wa.me/55${LINHA_COMERCIAL_MOOPE.sufixo}?text=${encodeURIComponent(
    `Olá, quero ver o ${marca.nome} para os clientes novos no WhatsApp.`,
  )}`;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-nav text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <Link href="/comercial" className="flex items-center gap-3">
            {marca.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={marca.logoUrl}
                alt={marca.nome}
                className="h-10 w-auto max-w-[12rem] object-contain"
              />
            ) : (
              <span className="text-lg font-bold tracking-tight">{marca.nome}</span>
            )}
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href={CAMINHO_DO_ESCRITORIO}
              className="rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Escritório
            </Link>
            <Link
              href={CAMINHO_DO_TUTORIAL}
              className="rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Como responde
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Entrar
            </Link>
          </div>
        </div>

        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-20 lg:pt-12">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-white/60">
              CRM no WhatsApp
            </p>
            <h1 className="mt-5 max-w-xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Cliente novo no WhatsApp. O time responde. A venda fica no funil.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/75">
              Chegou mensagem, alguém assume, a etapa muda. O {marca.nome} é o CRM dessa
              mesa — montado com a sua operação, não um cadastro que a pessoa preenche sozinha.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsapp}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground shadow-md transition-colors hover:bg-accent-hover"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                Falar no WhatsApp
              </a>
              <a
                href={`mailto:${EMAIL_FLUXO_COMERCIAL}?subject=${encodeURIComponent(`Quero o ${marca.nome} para clientes novos`)}`}
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                Escrever para o comercial
              </a>
            </div>
            <p className="mt-5 text-sm text-white/55">
              {LINHA_COMERCIAL_MOOPE.display}
              <span className="mx-2 text-white/30">·</span>
              {EMAIL_FLUXO_COMERCIAL}
            </p>
          </div>

          <figure className="rounded-3xl bg-white/10 p-3 ring-1 ring-white/15">
            <div className="rounded-2xl bg-[var(--color-surface)] p-4 text-foreground shadow-lg sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <figcaption className="text-sm font-semibold">Caixa de entrada</figcaption>
                <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
                  1 cliente novo
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {CONVERSAS.map((c) => (
                  <li
                    key={c.nome}
                    className={`rounded-xl border px-3 py-3 ${
                      c.novo ? "border-accent bg-accent-soft" : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{c.nome}</p>
                      <span className="text-xs text-muted-foreground">{c.quando}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{c.texto}</p>
                    {c.novo ? (
                      <p className="mt-2 text-xs font-medium text-accent">Novo · ninguém respondeu</p>
                    ) : null}
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {FUNIL.map((f) => (
                  <div
                    key={f.etapa}
                    className={`rounded-lg px-1.5 py-2 text-center ${
                      f.ativo ? "bg-nav text-white" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <p className="text-sm font-semibold leading-none">{f.n}</p>
                    <p className="mt-1 text-[10px] leading-tight">{f.etapa}</p>
                  </div>
                ))}
              </div>
            </div>
          </figure>
        </section>
      </header>

      <main>
        <section className="border-b border-border">
          <ol className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
            {CAMINHO.map((passo, i) => {
              const Icone = passo.icone;
              return (
                <li key={passo.titulo} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                      <Icone className="size-5" aria-hidden="true" />
                    </span>
                    {i < CAMINHO.length - 1 ? (
                      <ArrowRight className="hidden size-4 text-muted-foreground lg:block" aria-hidden="true" />
                    ) : null}
                  </div>
                  <h2 className="mt-4 text-base font-semibold">{passo.titulo}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{passo.texto}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              O cliente novo não pode sumir no meio da conversa.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              CRM de verdade é isso: a mensagem vira pessoa, a pessoa vira etapa, a etapa tem dono.
            </p>
          </div>
          <ul className="mt-12 grid gap-4 lg:grid-cols-3">
            {OFERTAS.map((oferta) => {
              const Icone = oferta.icone;
              return (
                <li key={oferta.titulo} className="rounded-3xl border border-border bg-background p-7">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-nav text-white">
                    <Icone className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-xl font-bold tracking-tight">{oferta.titulo}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{oferta.texto}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <VitrineMoopePublica />

        <section className="border-y border-border bg-muted/40">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Como a conta nasce</h2>
              <p className="mt-4 text-muted-foreground">
                Quem cria o acesso é o administrador, depois que o serviço está combinado. Se o
                convite já chegou, entre com o e-mail dele.
              </p>
              <Link
                href="/login"
                className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-foreground underline underline-offset-4"
              >
                Já fui convidado — entrar
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ol className="space-y-6">
              {PASSOS.map((passo, i) => (
                <li key={passo.titulo} className="flex gap-4">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-nav text-sm font-medium text-white">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{passo.titulo}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-nav text-white">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-6 py-16 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">Quer o CRM na sua operação?</h2>
              <p className="mt-3 max-w-xl text-white/70">
                Manda um oi. A resposta é o desenho do atendimento — quem fala, quando passa para
                uma pessoa, o que acontece com o cliente novo.
              </p>
            </div>
            <a
              href={whatsapp}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Falar no WhatsApp
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{marca.nome}</p>
          <p>
            <a className="underline underline-offset-4 hover:text-foreground" href={whatsapp}>
              {LINHA_COMERCIAL_MOOPE.display}
            </a>
            <span className="mx-2">·</span>
            <a
              className="underline underline-offset-4 hover:text-foreground"
              href={`mailto:${EMAIL_FLUXO_COMERCIAL}`}
            >
              {EMAIL_FLUXO_COMERCIAL}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

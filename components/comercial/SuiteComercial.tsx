import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Calendar,
  Car,
  ChartBar,
  Clock,
  HeartPulse,
  Inbox,
  Kanban,
  KeyRound,
  Megaphone,
  MessageCircle,
  Radar,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Stethoscope,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";

import { VitrineMoopePublica } from "@/components/comercial/VitrineMoopePublica";
import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";
import { CAMINHO_DO_TUTORIAL } from "@/lib/ajuda/modo-misto";
import { EXEMPLOS_DE_CONSULTA } from "@/lib/assessor/comando";
import type { MarcaDeSaida } from "@/lib/branding/saida";
import { catalogoDePacks } from "@/lib/business-packs/catalogo";

const ANCORAS = [
  { href: "#mesa", label: "O sistema" },
  { href: "#assessor", label: "Meu Assessor" },
  { href: "#ia", label: "IA e bots" },
  { href: "#modelos", label: "Modelos" },
  { href: "#ligacoes", label: "Ligações" },
] as const;

const MESA = [
  {
    icone: Inbox,
    titulo: "Caixa de WhatsApp e Instagram",
    texto:
      "WhatsApp e Instagram na mesma lista, com o ícone de onde entrou. Comentário de post vira conversa. Cliente novo aparece na hora.",
  },
  {
    icone: Kanban,
    titulo: "Funil com dono",
    texto: "Cada pessoa numa etapa. Dá para ver quem esfriou, quem está sem próximo passo e quem está perto de fechar.",
  },
  {
    icone: Bot,
    titulo: "Bot e recados",
    texto: "Menu 1, 2, 3 no WhatsApp e mensagens que saem sozinhas — no silêncio, depois da proposta, na confirmação da agenda.",
  },
  {
    icone: Sparkles,
    titulo: "Assistente que estuda a empresa",
    texto: "Responde com o que você ensinou. Sem fonte, pergunta ou passa para uma pessoa. Não inventa preço nem prazo.",
  },
  {
    icone: Smartphone,
    titulo: "Meu Assessor no seu WhatsApp",
    texto: "Avisa cliente novo e resposta. E responde o painel quando você pede, em português, no celular.",
  },
  {
    icone: Store,
    titulo: "Modelo do seu ramo",
    texto: "Comercial, clínica, escritório, locação, software — ou um quadro montado com as palavras da sua empresa.",
  },
] as const;

const DIA = [
  { icone: Calendar, titulo: "Agenda", texto: "O que está marcado, com quem e quem atende." },
  { icone: Megaphone, titulo: "Campanhas", texto: "Quem recebe, a mensagem e o resultado do disparo." },
  { icone: Radar, titulo: "Radar", texto: "Quem esfriou e ainda está aberto, antes de morrer sem resposta." },
  { icone: MessageCircle, titulo: "Respostas rápidas", texto: "Scripts seus ou da equipe, na hora de responder." },
  { icone: Users, titulo: "Fila do time", texto: "Quem recebe cada cliente novo e quanta conversa cada um aguenta." },
  { icone: ChartBar, titulo: "Desempenho", texto: "Fila, funil, próxima ação e campanhas — hoje, 7 ou 30 dias." },
  { icone: ShieldCheck, titulo: "LGPD", texto: "Pedido de exportação e de exclusão, com trilha do que foi feito." },
  { icone: Webhook, titulo: "Webhook e API", texto: "O que acontece aqui pode avisar o sistema que a empresa já usa." },
  { icone: BookOpen, titulo: "Conhecimento", texto: "Textos e documentos da empresa, para o assistente citar a fonte." },
  { icone: KeyRound, titulo: "Teto da IA", texto: "Quanto foi gasto no mês e onde a inteligência para." },
] as const;

const RECADOS = [
  {
    quando: "2 horas sem resposta",
    texto: "O time não respondeu: sai um recado. A pessoa responde e o recado para.",
  },
  {
    quando: "Entrou em proposta",
    texto: "Espera e pergunta se deu para avaliar. O texto é o da empresa.",
  },
  {
    quando: "Agenda marcada",
    texto: "Confirma o horário. Remarcar é responder a mesma mensagem.",
  },
  {
    quando: "Negócio fechado",
    texto: "Pede um retorno simples. Sem nota inventada, sem diagnóstico.",
  },
] as const;

const PASSOS = [
  {
    titulo: "Você conta como vende hoje",
    texto: "O que a empresa vende, quem atende, e onde a conversa se perde — no WhatsApp, no Instagram ou nos dois.",
  },
  {
    titulo: "A operação é montada em cima disso",
    texto: "Caixa, funil, bot, conhecimento e o roteiro de quando uma pessoa assume. Sem plano grátis e sem a pessoa se cadastrar sozinha.",
  },
  {
    titulo: "O administrador abre a porta",
    texto: "Convida o time. Cada pessoa cria a senha no convite e entra.",
  },
] as const;

const PERGUNTAS = [
  {
    q: "Dá para criar a conta agora?",
    a: "Não. Quem ainda não tem acesso fala com o comercial. A conta abre quando a operação está combinada, e o administrador convida o time.",
  },
  {
    q: "Serve só locadora ou escritório?",
    a: "Não. O sistema atende quem vende conversando. Há modelo pronto para comercial, serviço, clínica, odontologia, software, advocacia e locação — veículo, máquina, ferramenta ou imóvel. Se o ramo não estiver na lista, o modelo personalizado monta as etapas e as palavras.",
  },
  {
    q: "O que o Meu Assessor faz?",
    a: "Quem está na lista recebe no próprio WhatsApp o aviso de cliente novo e o aviso de resposta. Também pede o painel em português: resumo, funil, fila, ganhos de hoje, leads da semana.",
  },
  {
    q: "O assistente inventa preço ou prazo?",
    a: "Não. Ele responde com o que a empresa ensinou. Sem fonte, pergunta ou passa para uma pessoa. Quem decide o que a IA pode fazer sozinha é a empresa.",
  },
  {
    q: "Preciso ligar a Moope ou o FaceJus?",
    a: "Não. As duas ligações são para quem já opera nesses sistemas. Caixa, funil, bot, assistente e Meu Assessor funcionam sozinhos. Outro sistema entra por webhook ou por chave de API.",
  },
  {
    q: "Por onde o cliente fala?",
    a: "Pela API da Meta: número oficial, número comprado num parceiro, e Instagram. O QR também existe, para grupo e conversa já aberta, e não é a API oficial. Fora de 24 horas, no oficial, só sai modelo aprovado. A Meta cobra a conversa e pode baixar a qualidade do número.",
  },
  {
    q: "E o Squad?",
    a: "O site deles, lido em 11 de dezembro de 2026, cobra de R$ 1.500 a R$ 7.500 por mês, em contrato de 12 meses. O plano em destaque é R$ 3.000: dois agentes e três acessos. O que compete é atendimento e venda no WhatsApp. Aqui a licença não tem mensalidade nem taxa por pessoa, a equipe entra inteira, e os dados ficam na máquina de quem opera. Proposta com preço ainda não sai sozinha. Nota fiscal, jurídico, RH e anúncio pago não são desta mesa.",
  },
] as const;

const SQUAD_PLANOS = [
  { plano: "Starter", valor: "R$ 1.500", detalhe: "por mês · 1 agente · 1 acesso" },
  { plano: "Business", valor: "R$ 3.000", detalhe: "por mês · 2 agentes · 3 acessos" },
  { plano: "Enterprise", valor: "R$ 7.500", detalhe: "por mês · 6 agentes · 10 acessos" },
] as const;

const SQUAD_LINHAS = [
  {
    tema: "Atendimento e funil",
    deles: "Um agente com nome, quadro e mentoria.",
    nosso: "Caixa, funil, agenda, equipe e histórico. A operação, não um quadro alugado.",
  },
  {
    tema: "WhatsApp",
    deles: "Só a API oficial da Meta.",
    nosso:
      "API oficial e, à parte, o QR. Grupo completo fica no QR. Campanha em massa com modelo sai no número da API Oficial.",
  },
  {
    tema: "Instagram",
    deles: "Não é o produto que o site vende hoje.",
    nosso:
      "Direct na mesma caixa. Comentário, ranking do que gerou conversa e rascunho pedem uma autorização a mais. Publicar só com o ok de uma pessoa.",
  },
] as const;

const ICONE_DO_PACK: Record<string, LucideIcon> = {
  locadora_veiculos: Car,
  escritorio_advocacia: Scale,
  vendas_saas: Sparkles,
  comercial_geral: Store,
  clinica_medica: Stethoscope,
  clinica_odontologica: HeartPulse,
};

const CONVERSAS = [
  {
    nome: "Marina Alves",
    canal: "WhatsApp",
    quando: "agora",
    texto: "Oi, vi o anúncio. Ainda tem horário esta semana?",
    selo: "Cliente novo · ninguém respondeu",
    novo: true,
  },
  {
    nome: "Carlos Menezes",
    canal: "Instagram",
    quando: "14 min",
    texto: "Pode me mandar a proposta de novo?",
    selo: "Proposta · Ana",
    novo: false,
  },
  {
    nome: "Clínica Norte",
    canal: "WhatsApp",
    quando: "1 h",
    texto: "Somos seis. Como funciona para a equipe?",
    selo: "Assistente pediu o tamanho",
    novo: false,
  },
] as const;

const COLUNAS = [
  { etapa: "Novo", n: "4", tom: "bg-[var(--funnel-1)]" },
  { etapa: "Conversa", n: "6", tom: "bg-[var(--funnel-2)]" },
  { etapa: "Proposta", n: "3", tom: "bg-[var(--funnel-3)]" },
  { etapa: "Fechou", n: "2", tom: "bg-[var(--funnel-5)]" },
] as const;

function fala(texto: string) {
  return EXEMPLOS_DE_CONSULTA.find((item) => item.fala === texto);
}

export function SuiteComercial({
  marca,
  whatsapp,
  email,
  telefone,
}: {
  marca: Pick<MarcaDeSaida, "nome" | "logoUrl">;
  whatsapp: string;
  email: string;
  telefone: string;
}) {
  const packs = catalogoDePacks();
  const resumo = fala("resumo");
  const funil = fala("como está o funil");
  const mailto = `mailto:${email}?subject=${encodeURIComponent(`Quero o ${marca.nome} na operação`)}`;

  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="suite-comercial">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-nav text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
          <Link href="/comercial" className="flex min-w-0 items-center gap-3">
            {marca.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={marca.logoUrl} alt={marca.nome} className="h-9 w-auto max-w-[10rem] object-contain" />
            ) : (
              <span className="truncate text-lg font-bold tracking-tight">{marca.nome}</span>
            )}
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-white/75 lg:flex">
            {ANCORAS.map((ancora) => (
              <a key={ancora.href} href={ancora.href} className="hover:text-white">
                {ancora.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:text-white"
            >
              Entrar
            </Link>
            <a
              href={whatsapp}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Falar no WhatsApp</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          </div>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-6 pb-3 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] lg:hidden">
          {ANCORAS.map((ancora) => (
            <a
              key={ancora.href}
              href={ancora.href}
              className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-xs text-white/80"
            >
              {ancora.label}
            </a>
          ))}
        </nav>
      </header>

      <section
        className="bg-nav text-white"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--moope-cyan) 28%, transparent), transparent 46%), radial-gradient(ellipse at 0% 80%, color-mix(in srgb, var(--moope-primary) 22%, transparent), transparent 42%)",
        }}
      >
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/55">
              CRM, bot e assistente no WhatsApp
            </p>
            <h1 className="mt-5 max-w-xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Cliente novo no WhatsApp. O funil anda. O dono vê do celular.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/75">
              O {marca.nome} é a mesa da venda: caixa, etapas, agenda, campanha, bot e assistente.
              Serve loja, clínica, escritório, locação, serviço ou software. A Moope e o FaceJus
              entram só quando a empresa já usa esses sistemas.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsapp}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground shadow-md hover:bg-accent-hover"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                Falar no WhatsApp
              </a>
              <a
                href={mailto}
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-medium text-white hover:bg-white/10"
              >
                Escrever para o comercial
              </a>
            </div>
            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/55">
              <span className="whitespace-nowrap">{telefone}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{email}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>sem cadastro aberto</span>
            </p>
          </div>

          <div className="grid gap-4">
            <QuadroCaixa />
            <QuadroAssessorMini resumo={resumo?.oQueFaz ?? "Painel do dia."} />
          </div>
        </div>
      </section>

      <section id="mesa" className="scroll-mt-24 border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">A mesa</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              A mensagem vira pessoa. A pessoa vira etapa. A etapa tem dono.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              A venda começa na conversa. A mensagem vira pessoa, a pessoa vira etapa, a etapa tem dono —
              até o fechamento.
            </p>
          </div>
          <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MESA.map((item) => {
              const Icone = item.icone;
              return (
                <li key={item.titulo} className="rounded-3xl border border-border bg-[var(--color-surface)] p-6 shadow-sm">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-nav text-white">
                    <Icone className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold tracking-tight">{item.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.texto}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="border-b border-border bg-[var(--color-surface)]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">01 · Funil</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Quem esfriou deixa de ser surpresa.</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              O quadro mostra a etapa, o próximo passo e o atraso. O radar lista quem ainda está aberto e
              parou de responder. O desempenho fecha a semana: novos, ganhos, perdidos e a conversão.
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-relaxed">
              <li className="flex gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                Próxima ação escrita no card — quem cobra, e quando.
              </li>
              <li className="flex gap-3">
                <Radar className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                Contato 360: a pessoa, as conversas e o histórico no mesmo lugar.
              </li>
            </ul>
          </div>
          <QuadroFunil />
        </div>
      </section>

      <section id="assessor" className="scroll-mt-24 bg-nav text-white">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 py-20 lg:grid-cols-[0.9fr_1.1fr]">
          <TelefoneAssessor
            resumo={resumo?.oQueFaz ?? "Painel do dia: novos, abertos, ganhos, fila e funil."}
            funil={funil?.oQueFaz ?? "Quantos em cada etapa."}
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/55">02 · Meu Assessor</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
              O dono pergunta o CRM no WhatsApp.
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-white/75">
              Cliente novo chega e o celular avisa. Alguém responde e avisa de novo. Fora da mesa,
              a frase basta: resumo, fila, funil, ganhos de hoje. O {marca.nome} devolve o número.
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                ["resumo", "O dia inteiro num recado."],
                ["como está o funil", "Quantos em cada etapa."],
                ["fila", "Quem está sem dono."],
                ["ganhos de hoje", "O que fechou."],
              ].map(([falaItem, legenda]) => (
                <li key={falaItem} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="font-mono text-sm text-[var(--nav-icon-cyan)]">“{falaItem}”</p>
                  <p className="mt-1 text-sm text-white/70">{legenda}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-white/50">
              Ligar e desligar o aviso também é frase: “ligar alerta lead”, “desligar alerta resposta”.
            </p>
          </div>
        </div>
      </section>

      <section id="ia" className="scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">03 · IA e bots</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              O bot atende. A pessoa assume quando importa.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Menu no WhatsApp, recado no silêncio, assistente com o material da empresa, e um roteador
              que decide qual conversa fica com a IA e qual vai para o time.
            </p>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-3xl border border-border bg-[var(--color-surface)] p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-2xl bg-[var(--ai-soft)] text-[var(--color-ai-fg)]">
                  <Bot className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-xl font-bold tracking-tight">O que sai sozinho</h3>
              </div>
              <ol className="mt-6 space-y-4">
                {RECADOS.map((recado, i) => (
                  <li key={recado.quando} className="flex gap-4">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-nav text-xs font-medium text-white">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold">{recado.quando}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{recado.texto}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col gap-4">
              <article className="flex-1 rounded-3xl bg-nav p-6 text-white">
                <Sparkles className="size-5 text-[var(--nav-icon-cyan)]" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-bold">Assistente com fonte</h3>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  Você ensina com texto e documento. Ele atende em nome da empresa, numa conversa só.
                  Preço, prazo, diagnóstico e andamento que não estão no material não são inventados —
                  a conversa vai para uma pessoa.
                </p>
              </article>
              <article className="flex-1 rounded-3xl border border-border bg-[var(--color-surface)] p-6">
                <h3 className="text-xl font-bold">Quem pega a conversa</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  O roteador escolhe o assistente. O alerta aparece quando a IA precisa de uma decisão.
                  O uso do mês tem teto. A evolução mostra onde ele erra e o que ainda falta ensinar.
                </p>
              </article>
            </div>
          </div>

          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["Chegou a mensagem", "O menu 1, 2, 3 entende a escolha e o que a pessoa escreveu."],
              ["Ficou em silêncio", "O recado sai. Se a pessoa responder, a sequência para."],
              ["Precisa de gente", "A conversa muda de dono. O histórico continua na mesma ficha."],
            ].map(([titulo, texto], i) => (
              <li key={titulo} className="rounded-3xl border border-border p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Passo {i + 1}</p>
                <h3 className="mt-2 font-bold">{titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="modelos" className="scroll-mt-24 border-y border-border bg-[var(--color-surface)]">
        <div className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">04 · Modelos prontos</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                A empresa não começa do zero.
              </h2>
              <p className="mt-4 text-lg text-muted-foreground">
                Cada modelo traz funil, palavras, recados e o jeito de o assistente falar. Clínica chama
                de paciente. Locação fala de reserva. Comercial fala de proposta. O miolo é o mesmo.
              </p>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Locação também cobre máquinas, ferramentas e imóveis. O modelo personalizado existe para
              o ramo que não está na lista.
            </p>
          </div>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {packs.map((pack) => {
              const Icone = ICONE_DO_PACK[pack.id] ?? Store;
              return (
                <li key={pack.id} className="rounded-3xl border border-border bg-background p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                      <Icone className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                      {pack.category}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{pack.label}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{pack.description}</p>
                </li>
              );
            })}
            <li className="rounded-3xl border border-dashed border-border bg-background p-6 sm:col-span-2 lg:col-span-3">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-nav text-white">
                  <SlidersHorizontal className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-lg font-bold">Personalizado</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Monta o quadro do seu jeito: etapas, campos e o vocabulário — lead, cliente, paciente,
                    pedido, pago, agendado. Qualquer empresa que vende conversando cabe aqui.
                  </p>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-bold tracking-tight">O resto do dia, no mesmo lugar</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Agenda, campanha, fila, desempenho e o pedido de dados do cliente ficam na mesma mesa da conversa.
          </p>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DIA.map((item) => {
              const Icone = item.icone;
              return (
                <li key={item.titulo} className="rounded-2xl border border-border p-4">
                  <Icone className="size-4 text-accent" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-bold">{item.titulo}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.texto}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="ligacoes" className="scroll-mt-24">
        <div className="mx-auto w-full max-w-6xl px-6 pb-4 pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">05 · Ligações</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
              A operação inteira já funciona. A Moope e o FaceJus ligam quem já usa esses sistemas.
            </h2>
          <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
            Quem opera frota na Moope faz o WhatsApp falar o que a gestão já sabe. Quem opera no
            FaceJus manda cliente e processo, e a equipe atende no CRM. Os dois continuam donos do
            que é deles. O restante de qualquer empresa entra por webhook ou por uma chave de API.
          </p>
          <Link
            href={CAMINHO_DO_ESCRITORIO}
            className="mt-6 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
          >
            Ver o manual do escritório
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <VitrineMoopePublica />
      </section>

      <section className="border-b border-border bg-muted/40">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Como a conta nasce</h2>
            <p className="mt-4 text-muted-foreground">
              Quem cria o acesso é o administrador, depois que o serviço está combinado. Se o convite
              já chegou, entre com o e-mail dele.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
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

      <section id="squad" className="scroll-mt-24 border-b border-border" data-testid="comparacao-squad">
        <div className="mx-auto w-full max-w-6xl px-6 py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Comparado com o Squad
          </p>
          <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Eles alugam o funcionário. O {marca.nome} é a mesa.
          </h2>
          <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
            Preço lido em squad.com no dia 11 de dezembro de 2026. Os três planos são anuais, de 12
            meses. No ano: R$ 18 mil, R$ 36 mil e R$ 90 mil, antes da conta da Meta por mensagem. A
            licença daqui não tem mensalidade.
          </p>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {SQUAD_PLANOS.map((plano) => (
              <li
                key={plano.plano}
                className={`rounded-3xl border p-6 ${plano.plano === "Business" ? "border-nav bg-nav text-white" : "border-border bg-[var(--color-surface)]"}`}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-70">{plano.plano}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight">{plano.valor}</p>
                <p className="mt-2 text-sm opacity-80">{plano.detalhe}</p>
              </li>
            ))}
          </ul>
          <div className="mt-8 overflow-hidden rounded-3xl border border-border">
            <div className="grid grid-cols-[1.1fr_1fr_1.2fr] gap-3 bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Onde</span>
              <span>Squad</span>
              <span>{marca.nome}</span>
            </div>
            {SQUAD_LINHAS.map((linha) => (
              <div
                key={linha.tema}
                className="grid gap-2 border-t border-border px-4 py-4 text-sm md:grid-cols-[1.1fr_1fr_1.2fr] md:gap-3"
              >
                <p className="font-semibold">{linha.tema}</p>
                <p className="text-muted-foreground">{linha.deles}</p>
                <p>{linha.nosso}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            O que não prometemos: número que nunca cai, anúncio pago, métrica privada de concorrente,
            e orçamento com preço saindo sozinho. No número comprado num parceiro, o modelo aprovado
            sai na conversa; o disparo em massa com modelo está no número da API Oficial.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-bold tracking-tight">Perguntas diretas</h2>
        <div className="mt-8 divide-y divide-border rounded-3xl border border-border">
          {PERGUNTAS.map((item) => (
            <details key={item.q} className="group px-6 py-5">
              <summary className="cursor-pointer list-none font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.q}
                  <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-nav text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-6 py-16 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Quer esta mesa na sua operação?</h2>
            <p className="mt-3 max-w-xl text-white/70">
              Manda um oi. A resposta é o desenho: quem fala, quando o bot para, o que o Meu Assessor
              avisa e como o cliente novo entra no funil.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:items-end">
            <a
              href={whatsapp}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Falar no WhatsApp
            </a>
            <a href={mailto} className="text-sm text-white/70 underline underline-offset-4">
              {email}
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{marca.nome}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-2">
            <Link className="underline underline-offset-4 hover:text-foreground" href={CAMINHO_DO_ESCRITORIO}>
              Escritório
            </Link>
            <Link className="underline underline-offset-4 hover:text-foreground" href={CAMINHO_DO_TUTORIAL}>
              Como responde
            </Link>
            <a className="underline underline-offset-4 hover:text-foreground" href={whatsapp}>
              {telefone}
            </a>
            <a className="underline underline-offset-4 hover:text-foreground" href={`mailto:${email}`}>
              {email}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

function QuadroCaixa() {
  return (
    <figure className="overflow-hidden rounded-[1.6rem] bg-white text-slate-900 shadow-2xl ring-1 ring-white/15">
      <figcaption className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-rose-300" />
        <span className="size-2.5 rounded-full bg-amber-300" />
        <span className="size-2.5 rounded-full bg-emerald-300" />
        <span className="ml-2 text-xs font-medium text-slate-500">Caixa de entrada · exemplo</span>
        <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
          1 cliente novo
        </span>
      </figcaption>
      <ul className="space-y-2 p-3 sm:p-4">
        {CONVERSAS.map((c) => (
          <li
            key={c.nome}
            className={`rounded-2xl border px-3 py-3 ${c.novo ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{c.nome}</p>
              <span className="text-[11px] text-slate-500">{c.quando}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{c.texto}</p>
            <p className="mt-2 text-[11px] font-medium text-slate-500">
              {c.canal}
              <span className="mx-1.5 text-slate-300">·</span>
              {c.selo}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function QuadroAssessorMini({ resumo }: { resumo: string }) {
  return (
    <aside className="rounded-3xl border border-white/15 bg-[#071525]/90 p-4 text-white shadow-2xl backdrop-blur">
      <div className="flex items-center gap-2">
        <Smartphone className="size-4 text-[var(--nav-icon-cyan)]" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">Meu Assessor</p>
      </div>
      <p className="mt-3 rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2 text-sm">resumo</p>
      <p className="mt-2 rounded-2xl rounded-tr-sm bg-[var(--moope-primary)] px-3 py-2 text-sm leading-relaxed">{resumo}</p>
    </aside>
  );
}

function QuadroFunil() {
  return (
    <figure className="overflow-hidden rounded-[1.6rem] border border-border bg-white text-slate-900 shadow-lg">
      <figcaption className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <span className="text-sm font-semibold">Funil · exemplo</span>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">2 sem próxima ação</span>
      </figcaption>
      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
        {COLUNAS.map((coluna) => (
          <div key={coluna.etapa} className={`rounded-2xl p-3 ${coluna.tom}`}>
            <p className="text-[11px] font-medium text-slate-600">{coluna.etapa}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{coluna.n}</p>
            <div className="mt-3 space-y-2">
              <div className="h-10 rounded-xl bg-white/80 ring-1 ring-black/5" />
              <div className="h-10 rounded-xl bg-white/50 ring-1 ring-black/5" />
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}

function TelefoneAssessor({ resumo, funil }: { resumo: string; funil: string }) {
  return (
    <figure className="mx-auto w-full max-w-[22rem] rounded-[2.2rem] border border-white/15 bg-[#071525] p-3 shadow-2xl">
      <figcaption className="px-3 pb-3 pt-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">WhatsApp · exemplo</p>
        <p className="mt-1 text-sm font-semibold">Meu Assessor</p>
      </figcaption>
      <div className="space-y-2 rounded-[1.6rem] bg-[#0e1c30] p-3">
        <Balão lado="deles" texto="Cliente novo · Marina · Ainda tem horário esta semana?" />
        <BalaoVoce texto="resumo" />
        <Balão lado="nosso" texto={resumo} />
        <BalaoVoce texto="como está o funil" />
        <Balão lado="nosso" texto={funil} />
      </div>
    </figure>
  );
}

function Balão({ lado, texto }: { lado: "deles" | "nosso"; texto: string }) {
  const nosso = lado === "nosso";
  return (
    <p
      className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
        nosso ? "ml-auto rounded-tr-sm bg-[var(--moope-primary)]" : "rounded-tl-sm bg-white/10 text-white/90"
      }`}
    >
      {texto}
    </p>
  );
}

function BalaoVoce({ texto }: { texto: string }) {
  return (
    <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-white px-3 py-2 text-sm font-medium text-slate-900">
      {texto}
    </p>
  );
}

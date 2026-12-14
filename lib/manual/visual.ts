import type { TomDs } from "@/lib/design-system/tones";
import {
  Bell,
  BookOpen,
  Buildings,
  CalendarBlank,
  Car,
  ChartBar,
  ChartLineUp,
  ChatCircle,
  ClipboardText,
  ClockCounterClockwise,
  FlowArrow,
  Funnel,
  Handshake,
  Headset,
  House,
  InstagramLogo,
  Kanban,
  Key,
  Lightning,
  ListChecks,
  Lock,
  Megaphone,
  Palette,
  PlugsConnected,
  Question,
  Receipt,
  Robot,
  Scales,
  ShieldCheck,
  Storefront,
  UserCircle,
  Users,
  Warning,
  WebhooksLogo,
} from "@/lib/ui/icons";
import { CAPITULOS } from "@/lib/manual/conteudo";

type Icone = typeof BookOpen;

export type VisualDoCapitulo = {
  icone: Icone;
  tom: TomDs;
  grupo: string;
};

const VISUAL: Record<string, VisualDoCapitulo> = {
  "primeiro-acesso": { icone: Lightning, tom: "amber", grupo: "Começar" },
  "modelos-prontos": { icone: Storefront, tom: "blue", grupo: "Começar" },
  whatsapp: { icone: PlugsConnected, tom: "teal", grupo: "Começar" },
  mensagens: { icone: ChatCircle, tom: "indigo", grupo: "Operação" },
  "contatos-e-funis": { icone: Kanban, tom: "amber", grupo: "Operação" },
  agente: { icone: Robot, tom: "violet", grupo: "Operação" },
  conhecimento: { icone: BookOpen, tom: "cyan", grupo: "Operação" },
  "follow-up": { icone: FlowArrow, tom: "cyan", grupo: "Operação" },
  campanhas: { icone: Megaphone, tom: "violet", grupo: "Operação" },
  locadora: { icone: Car, tom: "teal", grupo: "Modelos" },
  advocacia: { icone: Scales, tom: "indigo", grupo: "Modelos" },
  "outros-modelos": { icone: Handshake, tom: "green", grupo: "Modelos" },
  rotina: { icone: Funnel, tom: "blue", grupo: "Dia a dia" },
  moope: { icone: Headset, tom: "blue", grupo: "Canais" },
  plataforma: { icone: Buildings, tom: "amber", grupo: "Dia a dia" },
  "nao-funciona": { icone: Warning, tom: "red", grupo: "Se travou" },
  instagram: { icone: InstagramLogo, tom: "violet", grupo: "Canais" },
  conexoes: { icone: PlugsConnected, tom: "teal", grupo: "Canais" },
  assessor: { icone: Bell, tom: "amber", grupo: "Canais" },
  facejus: { icone: Scales, tom: "indigo", grupo: "Canais" },
  webhooks: { icone: WebhooksLogo, tom: "cyan", grupo: "Canais" },
  inicio: { icone: House, tom: "blue", grupo: "Atendimento" },
  agenda: { icone: CalendarBlank, tom: "amber", grupo: "Atendimento" },
  radar: { icone: ChartLineUp, tom: "red", grupo: "Atendimento" },
  respostas: { icone: ChatCircle, tom: "indigo", grupo: "Atendimento" },
  funil: { icone: Kanban, tom: "amber", grupo: "Atendimento" },
  contatos: { icone: Users, tom: "teal", grupo: "Atendimento" },
  etapas: { icone: Funnel, tom: "blue", grupo: "Atendimento" },
  "campanha-nova": { icone: Megaphone, tom: "violet", grupo: "Atendimento" },
  "campanha-resultado": { icone: ChartBar, tom: "teal", grupo: "Atendimento" },
  analise: { icone: ChartLineUp, tom: "indigo", grupo: "Atendimento" },
  conectar: { icone: PlugsConnected, tom: "teal", grupo: "Atendimento" },
  desempenho: { icone: ChartBar, tom: "blue", grupo: "Atendimento" },
  "hub-ia": { icone: Robot, tom: "violet", grupo: "Inteligência" },
  roteadores: { icone: FlowArrow, tom: "cyan", grupo: "Inteligência" },
  chaves: { icone: Key, tom: "amber", grupo: "Inteligência" },
  provedores: { icone: Lightning, tom: "indigo", grupo: "Inteligência" },
  memoria: { icone: BookOpen, tom: "cyan", grupo: "Inteligência" },
  skills: { icone: Lightning, tom: "violet", grupo: "Inteligência" },
  casos: { icone: ClipboardText, tom: "amber", grupo: "Inteligência" },
  alertas: { icone: Warning, tom: "red", grupo: "Inteligência" },
  propostas: { icone: Handshake, tom: "green", grupo: "Inteligência" },
  execucoes: { icone: ClockCounterClockwise, tom: "indigo", grupo: "Inteligência" },
  uso: { icone: Receipt, tom: "teal", grupo: "Inteligência" },
  evolucao: { icone: ChartLineUp, tom: "violet", grupo: "Inteligência" },
  auditoria: { icone: ClockCounterClockwise, tom: "amber", grupo: "A empresa" },
  perfil: { icone: UserCircle, tom: "blue", grupo: "A empresa" },
  seguranca: { icone: Lock, tom: "indigo", grupo: "A empresa" },
  notificacoes: { icone: Bell, tom: "amber", grupo: "A empresa" },
  equipe: { icone: Users, tom: "teal", grupo: "A empresa" },
  distribuicao: { icone: FlowArrow, tom: "cyan", grupo: "A empresa" },
  organizacao: { icone: Buildings, tom: "blue", grupo: "A empresa" },
  negocio: { icone: Storefront, tom: "green", grupo: "Começar" },
  modelos: { icone: Storefront, tom: "blue", grupo: "Começar" },
  "meu-modelo": { icone: ListChecks, tom: "teal", grupo: "Começar" },
  "perfil-negocio": { icone: Buildings, tom: "indigo", grupo: "Começar" },
  marca: { icone: Palette, tom: "violet", grupo: "A empresa" },
  cobranca: { icone: Receipt, tom: "amber", grupo: "A empresa" },
  lgpd: { icone: ShieldCheck, tom: "indigo", grupo: "A empresa" },
  tokens: { icone: Key, tom: "amber", grupo: "A empresa" },
  "como-usar": { icone: BookOpen, tom: "blue", grupo: "Começar" },
  entrar: { icone: Lock, tom: "blue", grupo: "Começar" },
  "criar-conta": { icone: UserCircle, tom: "teal", grupo: "Começar" },
  convite: { icone: Users, tom: "green", grupo: "Começar" },
  senha: { icone: Lock, tom: "amber", grupo: "Começar" },
  verificacao: { icone: ShieldCheck, tom: "indigo", grupo: "Começar" },
};

export const GRUPOS_DO_MANUAL = [
  "Canais",
  "Atendimento",
  "Inteligência",
  "Começar",
  "Operação",
  "Modelos",
  "A empresa",
  "Dia a dia",
  "Se travou",
] as const;

export function visualDoCapitulo(id: string): VisualDoCapitulo {
  return VISUAL[id] ?? { icone: Question, tom: "amber", grupo: "Dia a dia" };
}

export function capitulosPorGrupo() {
  return GRUPOS_DO_MANUAL.map((grupo) => ({
    grupo,
    capitulos: CAPITULOS.filter((c) => visualDoCapitulo(c.id).grupo === grupo),
  })).filter((g) => g.capitulos.length > 0);
}

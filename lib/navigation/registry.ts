import type { Icon as PhosphorIcon } from "@phosphor-icons/react";

import { moduloDoHref, podeVerModulo, type RetratoDeAcesso } from "@/lib/auth/acesso";
import { concessaoDoHref } from "@/lib/auth/concessoes";
import { ROLE_RANK, type Role } from "@/lib/auth/types";
import {
  Bell,
  BookOpen,
  Question,
  Brain,
  Buildings,
  CalendarBlank,
  Car,
  ChartBar,
  Megaphone,
  ChartLineUp,
  ClipboardText,
  ClockCountdown,
  ClockCounterClockwise,
  FileText,
  Flag,
  FlowArrow,
  Funnel,
  Gauge,
  House,
  Inbox,
  InstagramLogo,
  Kanban,
  Key,
  Lightbulb,
  ListChecks,
  Lock,
  Palette,
  Plugs,
  PlugsConnected,
  PuzzlePiece,
  Receipt,
  Robot,
  Scales,
  ScalesSimple,
  ShieldCheck,
  Signpost,
  Storefront,
  Tag,
  UserCircle,
  Users,
  UsersThree,
  WebhooksLogo,
} from "@/lib/ui/icons";

/**
 * Registro de navegação — a ÚNICA lista de destinos do app do tenant.
 *
 * Antes disto, três listas descreviam o mesmo conjunto e divergiam: `NAV_ITEMS`
 * no Sidebar, `LINKS` no hub de Configurações e `TABS` na área de IA. Sete telas
 * só eram alcançáveis por dentro da própria seção e uma não tinha link nenhum.
 *
 * Sidebar, hubs e a paleta ⌘K são PROJEÇÕES puras deste array — nenhum deles
 * decide o que existe, só desenha o que sai daqui. Tela nova aparece nos três
 * sem editar três arquivos, e `tests/unit/navegacao-completude.test.ts` reprova
 * o CI se uma rota nascer fora daqui.
 *
 * Doutrina: docs/doctrine/sistema-vivo.md — "por qual porta se chega até mim?"
 */

export type NavGroupId =
  | "atendimento"
  | "trabalho"
  | "crm"
  | "ia"
  | "canais"
  | "analise"
  | "organizacao";

export interface NavGroup {
  id: NavGroupId;
  label: string;
  /**
   * Hub do grupo, quando ele tem telas demais para caber no sidebar.
   * O rótulo é declarado junto do href porque não é derivável: "Ver tudo em IA"
   * é útil, "Ver tudo em Organização" seria gratuito quando a tela já se chama
   * Configurações e o usuário a conhece por esse nome.
   */
  hub?: { href: string; label: string };
}

export interface NavDestination {
  href: string;
  label: string;
  /** Aparece no card do hub e é texto buscável no ⌘K. Nunca vazio. */
  description: string;
  icon: PhosphorIcon;
  group: NavGroupId;
  /** Obrigatória em grupo com hub — é o agrupamento por jornada dentro dele. */
  section?: string;
  /** Ausente = viewer. Ver a regra de escolha abaixo. */
  minRole?: Role;
  /** Ausente = só no hub. `true` = uso diário, sobe para o sidebar. */
  sidebar?: boolean;
  /**
   * Porta de um módulo. Sem `true` no objeto de módulos, o destino sai do
   * menu e da busca. A URL continua existindo. Catálogo nasce desligado;
   * diagnóstico nasce ligado.
   */
  modulo?: "catalogo" | "diagnostico";
  healthDot?: boolean;
  /**
   * Palavras que a pessoa digita no ⌘K e que NÃO cabem no rótulo.
   * "resultados" acha Desempenho; "conversas" acha a Caixa de entrada.
   * Não cria tela nova — só evita que a função exista e ninguém a ache.
   */
  aliases?: readonly string[];
}

/** Texto que o ⌘K varre: rótulo + descrição + apelidos. */
export function textoBuscavel(
  d: Pick<NavDestination, "label" | "description" | "aliases">,
): string {
  return [d.label, d.description, ...(d.aliases ?? [])].join(" ");
}

/**
 * Grupos por OBJETIVO, na ordem de uso: o que se abre toda hora primeiro, o que
 * se ajusta uma vez por mês por último.
 *
 * "Análise" e não "Observabilidade": quem instala isto numa VPS é dono de PME,
 * não engenheiro. E configurar o sistema (grupo IA) é atividade diferente de
 * observar o sistema funcionando (grupo Análise) — por isso Evolução da IA mora
 * aqui, e não junto dos agentes.
 *
 * Hub só onde o grupo passa de 4 telas. Abaixo disso ele cabe inteiro no
 * sidebar, e um hub de 3 itens seria só um clique a mais para chegar onde já
 * dava para chegar.
 */
export const NAV_GROUPS: NavGroup[] = [
  { id: "atendimento", label: "Operação" },
  { id: "trabalho", label: "Trabalho" },
  { id: "crm", label: "CRM" },
  { id: "ia", label: "Automação & IA", hub: { href: "/app/ai", label: "IA" } },
  { id: "canais", label: "Integrações" },
  { id: "analise", label: "Análise" },
  {
    id: "organizacao",
    label: "Organização",
    hub: { href: "/app/settings", label: "Configurações" },
  },
];

/**
 * Grupo cujo hub vive no RODAPÉ fixo do sidebar, fora da área que rola.
 *
 * Medido em tela (1280×768, o notebook comum): com todos os grupos na área
 * rolável, o conteúdo dava 1019px contra 663px visíveis — Configurações ficava
 * fora da dobra em TODAS as alturas testadas, inclusive 1080px. É o item que
 * mais se procura quando não se acha algo; deixá-lo dependendo de scroll
 * recriaria, em outra forma, o problema que esta reorganização veio resolver.
 */
export const GRUPO_NO_RODAPE: NavGroupId = "organizacao";

/**
 * Como `minRole` foi escolhido — medido tela a tela, não estimado:
 *
 *   1. A página redireciona por papel?  → usa esse papel. Assim a navegação
 *      nunca mostra um link que morre em /403.
 *   2. Não redireciona, mas a navegação antiga já filtrava? → mantém o filtro
 *      antigo, para esta mudança reorganizar sem alterar quem vê o quê.
 *   3. Nenhum dos dois → viewer.
 *
 * `ROLE_RANK` só distingue papel dentro do tenant; capacidade interna da tela
 * (`canShare` em Respostas rápidas, `canCompare` em Desempenho) NÃO é porta
 * fechada e por isso não vira `minRole`.
 */
export const NAV_DESTINATIONS: NavDestination[] = [
  // ---- Atendimento — onde o operador passa o dia ----
  {
    href: "/app/inicio",
    label: "Início",
    description: "O que precisa da sua atenção hoje — e o que ainda falta configurar.",
    icon: House,
    group: "atendimento",
    sidebar: true,
  },
  {
    href: "/app/inbox",
    label: "Caixa de entrada",
    description:
      "As conversas com clientes. O canal fica na conversa — WhatsApp ou Instagram.",
    aliases: [
      "conversas",
      "inbox",
      "mensagens",
      "whatsapp",
      "instagram",
      "atendimento",
      "engrenagem",
      "cuidados da caixa",
      "limpar caixa",
      "zerar fila",
    ],
    icon: Inbox,
    group: "atendimento",
    sidebar: true,
  },
  {
    // Renomeado de "Templates": estes são scripts do atendente, consumidos pelo
    // Composer do inbox. O nome "Templates" fica livre para os da Meta (HSM),
    // onde é o termo técnico correto.
    href: "/app/templates",
    label: "Respostas rápidas",
    description: "Scripts salvos para responder mais rápido, seus ou da equipe.",
    icon: FileText,
    group: "organizacao",
    section: "Sua empresa",
  },

  // ---- CRM — o funil ----
  {
    // ⚠️ ERA "Kanban", e a URL continua sendo. O nome saiu da interface porque o
    // produto tinha CINCO vocabulários para a mesma coisa — "Kanban" no menu,
    // "Pipelines" no título desta tela, "Funis" no menu ao lado, "funil" em todo
    // o corpo dela e "quadro" no onboarding inteiro. Três deles no mesmo
    // viewport: o <h1> dizia "Pipelines", o estado vazio dizia "Sem pipelines
    // configurados" e o botão embaixo dizia "Criar meu primeiro funil".
    //
    // Ficou "Funis" porque é o que esta tela É: a lista dos funis, de onde se
    // abre o quadro de cada um. "Pipeline" é palavra de quem construiu o
    // sistema; "funil de vendas" é palavra de quem vende.
    href: "/app/kanban",
    label: "Funis",
    description: "Seus funis de venda — clique em um para abrir o quadro de clientes.",
    aliases: ["funil", "pipeline", "kanban", "quadro", "leads", "oportunidades"],
    icon: Kanban,
    group: "atendimento",
    sidebar: true,
  },
  {
    href: "/app/contacts",
    label: "Contatos",
    description: "Pessoas da operação, com ficha, endereço e proposta.",
    aliases: ["clientes", "pessoas", "360", "ficha"],
    icon: Users,
    group: "atendimento",
    sidebar: true,
  },
  {
    href: "/app/catalogo",
    label: "Produtos e serviços",
    description: "O que a empresa oferece, com foto, descrição e valor ou sob consulta.",
    aliases: ["catálogo", "preço", "sob consulta"],
    icon: Tag,
    group: "atendimento",
    sidebar: true,
    modulo: "catalogo",
  },
  {
    href: "/app/casa",
    label: "Clientes e oferta",
    description: "Clientes, produtos e serviços, e o interruptor do catálogo.",
    aliases: ["catálogo", "catalogo", "produtos", "serviços", "módulos"],
    icon: Storefront,
    group: "atendimento",
    sidebar: true,
    modulo: "catalogo",
  },
  {
    // Entra em "atendimento", e não em "organizacao", porque a Agenda é onde o
    // dia acontece e não onde ele se configura: quem atende abre isto de manhã
    // junto com o Inbox. Os TIPOS de agendamento — que são configuração de
    // verdade — foram para Configurações, como este comentário previa: ver
    // `/app/settings/tenant/agenda` no grupo "organizacao". A disponibilidade
    // ainda não tem tela.
    href: "/app/agenda",
    label: "Agenda",
    description: "O que está marcado, com quem, e quem atende — seu e da equipe.",
    aliases: ["tarefas", "compromissos", "calendario", "calendário"],
    icon: CalendarBlank,
    group: "atendimento",
    sidebar: true,
  },
  {
    href: "/app/campanhas",
    label: "Campanhas",
    description: "Disparo comercial essencial: quem recebe, a mensagem e o resultado.",
    aliases: ["disparo", "marketing", "mensagem em massa"],
    icon: Megaphone,
    group: "atendimento",
    sidebar: true,
    minRole: "agent",
  },
  {
    href: "/app/radar",
    label: "Radar",
    description: "Quem esfriou e ainda está aberto — o que corre risco de morrer sem resposta.",
    aliases: ["parados", "risco", "esfriaram"],
    icon: ClockCountdown,
    group: "atendimento",
    sidebar: true,
  },
  {
    // A promessa que o comentário da Agenda fazia desde que ela nasceu. Aqui se
    // decide O QUE se pode marcar, quanto dura e quem atende — e é isto que a
    // tela de marcar e o agente de IA oferecem ao cliente.
    //
    // Nasceu porque a `calendar_event_types` tinha dez categorias no CHECK,
    // duração, buffers e antecedência mínima, e NÃO havia como criar ou editar
    // um tipo por lugar nenhum: a organização recebia três semeados e ficava com
    // eles para sempre.
    href: "/app/settings/tenant/agenda",
    label: "Tipos de agendamento",
    description: "O que se pode marcar, quanto dura, onde acontece e quem atende.",
    icon: CalendarBlank,
    group: "organizacao",
    // "Sua empresa", junto de Atendimento e Empresa: é configuração do NEGÓCIO,
    // não da conta de quem está logado. O gate `navegacao-registry` cobra a
    // seção em todo grupo que tem hub, e sem ela o destino não aparece no hub.
    section: "Sua empresa",
    // SEM `sidebar`, como as outras DEZ entradas de "organizacao": este grupo
    // tem hub, e se chega às telas dele por "Configurações". Eu tinha posto
    // `sidebar: true` e a cerca reprovou dizendo "a tela existe e não tem porta
    // na navegação" — a porta existia, era outra.
  },
  {
    // Estava enterrado em Configurações e ninguém sabia que existia — o achado
    // que originou esta reorganização. A URL não muda; só o lugar na navegação.
    //
    // ⚠️ ERA "Funis", nome que ele DISPUTAVA com o destino acima: os dois
    // listavam as mesmas linhas de `crm_pipelines`, lado a lado no mesmo grupo,
    // com nomes que não diziam qual servia para quê. A diferença real é o VERBO,
    // e é ela que o nome carrega agora: lá se ABRE o funil, aqui se CONFIGURA o
    // que ele significa.
    href: "/app/settings/tenant/pipelines",
    label: "Etapas do funil",
    description: "Criar, renomear e apagar as colunas de cada funil.",
    aliases: ["etapas", "colunas", "configurar funil", "apagar etapa"],
    icon: Funnel,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },

  // ---- Agente de IA — montar, ensinar, acompanhar ----
  {
    href: "/app/ai/agents",
    label: "Assistentes IA",
    description: "O jeito de falar do bot — o que ele sabe. O menu do WhatsApp fica em Bots.",
    aliases: ["agentes", "assistente", "ia", "cérebro"],
    icon: Robot,
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/ai/followups",
    // ⚠️ ERA "Automações". Quem atende no WhatsApp chama isso de bot — automação
    // e fluxo são jargão. A URL não muda; a aba Recados continua os lembretes.
    label: "Bots",
    description:
      "Bots / Fluxo WhatsApp — o menu 1, 2, 3 e os recados que o sistema manda sozinho.",
    aliases: [
      "automação",
      "automações",
      "follow-up",
      "followup",
      "fluxo",
      "fluxo whatsapp",
      "lembrete",
      "bot",
      "bots",
      "menu de atendimento",
    ],
    icon: FlowArrow,
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/ai/routers",
    label: "Roteadores",
    description: "Qual agente pega qual conversa, e quando o humano assume.",
    icon: Signpost,
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/credentials",
    label: "Credenciais",
    description: "A chave do provedor de IA que os agentes usam para pensar.",
    icon: Key,
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
  },
  {
    // O sistema chama modelo em 23 lugares e, até esta tela, a escolha vivia
    // espalhada por três pilhas de código e sete variáveis de ambiente — não
    // havia onde responder "quem usa IA aqui, e com qual chave?".
    href: "/app/ai/providers",
    label: "Provedores",
    description: "Qual inteligência atende cada parte do sistema — e o que acontece se ela falhar.",
    icon: Plugs,
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    // SEM `sidebar: true`, como as outras nove telas deste grupo. Adicionar as
    // duas telas novas à sidebar estourou a dobra em 900px — medido pelo e2e
    // `navegacao.spec.ts`, que existe justamente porque agrupar o menu o faz
    // crescer. Configurar provedor é tarefa de poucas vezes; o caminho é o hub
    // "Ver tudo em IA", igual a Credenciais, Conhecimento, Memória e Skills.
  },
  {
    href: "/app/ai/knowledge/sources",
    label: "Conhecimento",
    description: "Ensine o sistema sobre a empresa — textos, perguntas e documentos.",
    aliases: ["knowledge", "ensinar", "material", "precos", "preços", "documentos"],
    icon: BookOpen,
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/ai/memory",
    label: "Memória",
    description: "O que o agente já aprendeu sobre a sua operação e reaproveita.",
    icon: Brain,
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/skills",
    label: "Skills",
    description: "As ações que o agente pode executar sozinho durante o atendimento.",
    aliases: ["acoes", "ações", "ferramentas", "tools"],
    icon: PuzzlePiece,
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/cases",
    label: "Casos",
    description: "Os atendimentos que o agente conduziu, do início ao desfecho.",
    icon: ClipboardText,
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "agent",
  },
  {
    href: "/app/ai/inbox",
    label: "Alertas",
    description: "O que a IA encontrou e precisa de uma decisão sua.",
    icon: Flag,
    group: "ia",
    section: "Acompanhar o agente",
  },
  {
    // Órfã: nenhum lugar do app linkava para cá. O flywheel gerava propostas de
    // melhoria do agente e a fila só era vista por quem soubesse a URL.
    href: "/app/ai/proposals",
    label: "Propostas",
    description: "Melhorias que a IA sugere para si mesma, esperando sua decisão.",
    icon: Lightbulb,
    group: "ia",
    section: "Acompanhar o agente",
  },
  {
    // A tela de Uso responde "quanto gastei". Esta responde a pergunta que não
    // tinha lugar nenhum: "o agente parou de responder, o que aconteceu?".
    // Antes da migration 0128 ela seria impossível de construir com honestidade
    // — llm_calls só registrava sucesso.
    href: "/app/ai/runs",
    label: "Execuções",
    description: "O que a IA fez — e, quando falhou, o que aconteceu e o que fazer.",
    aliases: ["atividade da ia", "erro da ia", "falhou", "logs"],
    icon: ListChecks,
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "manager",
    // Idem: fora da sidebar para o menu não passar da dobra. Quem vem para cá
    // está diagnosticando, e chega pelo hub ou pelo link do aviso na Central.
  },
  {
    href: "/app/ai/usage",
    label: "Uso e orçamento",
    description: "Quanto a IA consumiu e qual é o teto de gasto do mês.",
    icon: Gauge,
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "manager",
  },

  // ---- Canais — por onde as mensagens entram e saem ----
  {
    href: "/app/connections",
    label: "Conexões",
    // Cobre os DOIS caminhos desde o PR #105: número por QR e canal oficial da
    // Meta (com os templates dele), cada um numa aba. A descrição cita "oficial"
    // e "Meta" de propósito — é por esses nomes que se procura no ⌘K, e a busca
    // varre a descrição além do rótulo.
    description:
      "Por onde o negócio fala com o cliente: WhatsApp (QR ou oficial) e Instagram.",
    aliases: ["conectar", "qr", "canal", "numero", "número", "direct", "instagram"],
    icon: PlugsConnected,
    group: "canais",
    minRole: "admin",
    sidebar: true,
    healthDot: true,
  },
  {
    href: "/app/instagram",
    label: "Instagram",
    description:
      "Posts, publicação e anúncios do Meta Business.",
    aliases: ["direct", "comentário", "comentario", "post", "concorrente", "rascunho", "meta", "anúncio", "anuncio", "marketing"],
    icon: InstagramLogo,
    group: "canais",
    minRole: "admin",
    sidebar: true,
  },
  {
    href: "/app/integrations/moope",
    label: "Integração MOOPE",
    description: "CRM conectado à locadora: cadastro, oferta e boleto.",
    icon: PuzzlePiece,
    group: "canais",
    minRole: "admin",
    sidebar: true,
  },
  {
    href: "/app/integrations/facejus",
    label: "Integração FaceJus",
    description: "O escritório manda cliente e processo, lê o funil e a inteligência responde o que já está no cadastro.",
    aliases: ["facejus", "escritório", "escritorio", "processo", "advogado", "jurídico", "juridico"],
    icon: Scales,
    group: "canais",
    minRole: "admin",
    sidebar: true,
  },
  {
    href: "/app/integrations/assessor",
    label: "Meu Assessor",
    description: "Avisa no WhatsApp quando entra cliente novo e responde o painel do CRM.",
    aliases: ["assessor", "whatsapp", "aviso", "cliente novo", "painel", "resumo", "fila"],
    icon: PuzzlePiece,
    group: "canais",
    minRole: "admin",
    sidebar: true,
  },
  {
    href: "/app/webhooks",
    label: "Webhooks",
    description: "Avise outros sistemas quando algo acontecer aqui dentro.",
    icon: WebhooksLogo,
    group: "organizacao",
    section: "Canais",
    minRole: "manager",
  },

  // ---- Análise — olhar o sistema funcionando ----
  {
    href: "/app/analise",
    label: "Diagnóstico",
    description: "O retrato da operação e um chat para perguntar o que os números significam.",
    aliases: ["análise", "analise", "perguntar", "chat", "operação", "operacao"],
    icon: ChartLineUp,
    group: "analise",
    sidebar: true,
    minRole: "manager",
    modulo: "diagnostico",
  },
  {
    href: "/app/metrics",
    label: "Desempenho",
    description: "Fila, funil, próxima ação e campanhas — Hoje, 7 ou 30 dias.",
    aliases: ["resultados", "metricas", "métricas", "kpis", "vendas", "conversao", "conversão"],
    icon: ChartBar,
    group: "organizacao",
    section: "Análise",
  },
  {
    // Observabilidade, não configuração: por isso não fica junto dos agentes.
    href: "/app/ai/evolution",
    label: "Evolução da IA",
    description: "Se o agente está melhorando, onde ele erra e o que falta ensinar.",
    icon: ChartLineUp,
    group: "organizacao",
    section: "Análise",
    minRole: "manager",
  },
  {
    href: "/app/audit",
    label: "Audit Log",
    description: "Quem fez o quê, quando — o histórico que não se apaga.",
    aliases: ["auditoria", "historico", "histórico"],
    icon: ClockCounterClockwise,
    group: "organizacao",
    section: "Análise",
    minRole: "manager",
  },

  // ---- Organização — conta, empresa, acesso ----
  {
    href: "/app/settings/profile",
    label: "Perfil",
    description: "Seu nome, idioma, fuso horário e avatar.",
    icon: UserCircle,
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/settings/security",
    label: "Segurança",
    description: "Senha de acesso, verificação em duas etapas e sessões.",
    aliases: ["senha", "password", "acesso", "mfa", "duas etapas"],
    icon: ShieldCheck,
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/settings/notifications",
    label: "Notificações",
    description: "Por onde e sobre o quê você quer ser avisado.",
    icon: Bell,
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/team",
    label: "Equipe",
    description: "Quem trabalha aqui, com qual papel e quanta conversa cada um aguenta.",
    aliases: ["time", "atendentes", "usuarios", "usuários"],
    icon: UsersThree,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    // A porta que faltava (issue #144): rodízio de atendimento e restrição de
    // visibilidade existiam inteiros no backend e não tinham NENHUMA tela — só
    // dava para ligar com UPDATE à mão no banco.
    href: "/app/settings/atendimento",
    label: "Distribuição de atendimento",
    description:
      "Portas do atendimento: quem recebe a conversa, o que a IA faz, o próximo passo no card, e a ajuda.",
    aliases: ["fila", "fila do whatsapp", "zerar fila", "limpar caixa", "modo da ia", "ciclo sdr"],
    icon: UsersThree,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    href: "/app/settings/tenant",
    label: "Organização",
    description: "Dados da empresa, retenção de dados, encarregado de LGPD, zerar a fila e limpar a caixa.",
    aliases: [
      "zerar fila",
      "limpar fila",
      "encerrar fila",
      "limpar caixa",
      "limpar caixa de entrada",
      "empresa",
    ],
    icon: Buildings,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "admin",
  },
  {
    href: "/app/settings/business",
    label: "Meu Negócio",
    description: "Nome, contato e tipo da empresa.",
    icon: Storefront,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    href: "/app/modelos-prontos",
    label: "Modelos prontos",
    description: "Escolha o tipo de operação da sua empresa.",
    aliases: ["pack", "nicho", "loja de modelos"],
    icon: Car,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    href: "/app/meu-modelo",
    label: "Meu modelo",
    description: "Termine a configuração do modelo ativo: WhatsApp, conhecimento e assistentes.",
    aliases: ["pack", "checklist", "locadora"],
    icon: Storefront,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
    // SEM sidebar: Meu Negócio + Modelos prontos já estão no hub; o banner
    // da loja e o ⌘K são a porta. Mais um item no menu estoura a dobra.
  },
  {
    href: "/app/settings/perfil",
    label: "Perfil do negócio",
    description: "O quadro padrão: locadora, venda do sistema, escritório, clínica…",
    icon: Storefront,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "admin",
    // SEM `sidebar`: mesma razão da Marca — o hub e o ⌘K já acham; mais um
    // item no menu estoura a dobra (e2e `navegacao.spec.ts`).
  },
  {
    href: "/app/settings/marca",
    label: "Marca",
    description: "O nome e a cor que sua empresa mostra dentro do sistema.",
    icon: Palette,
    group: "organizacao",
    section: "Sua empresa",
    // `admin` pelo mesmo motivo da linha de cima: o que se edita ali é
    // identidade da empresa, e dá-lo a `manager` o colocaria abaixo de billing e
    // de API tokens na mesma prancheta.
    minRole: "admin",
    // SEM `sidebar`: fica só no hub. Trocar a marca é tarefa de uma vez, e
    // agrupar o menu já o fez crescer — duas telas a mais estouraram a dobra em
    // 900px, medido pelo e2e `navegacao.spec.ts`.
  },
  {
    href: "/app/settings/modulos",
    label: "Módulos",
    description: "Liga o catálogo. A cobrança ainda não emite boleto.",
    aliases: ["catálogo", "ligar módulo"],
    icon: PuzzlePiece,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "admin",
  },
  {
    href: "/app/settings/billing",
    label: "Billing",
    description: "Plano e cobrança.",
    icon: Receipt,
    group: "organizacao",
    section: "Sua empresa",
    minRole: "admin",
  },
  {
    href: "/app/lgpd/requests",
    label: "LGPD",
    description: "Pedidos de exportação e exclusão de dados feitos por clientes.",
    icon: ScalesSimple,
    group: "organizacao",
    section: "Dados e acesso",
    minRole: "admin",
  },
  {
    href: "/app/settings/api-tokens",
    label: "Tokens de API",
    description: "Uma chave por sistema, com nome, validade e revogação.",
    icon: Lock,
    group: "organizacao",
    section: "Dados e acesso",
    minRole: "admin",
  },
  {
    href: "/app/settings/mcp",
    label: "MCP",
    description: "O endereço e a chave para o ChatGPT e o Claude lerem esta empresa. Não é a conexão do WhatsApp.",
    aliases: ["conectar", "chatgpt", "claude", "cursor", "plugin", "chave", "recado"],
    icon: PlugsConnected,
    group: "organizacao",
    section: "Dados e acesso",
    minRole: "admin",
  },
  {
    href: "/app/manual",
    label: "Como usar",
    description:
      "Guia ilustrado. Abre na tela em que você está; Voltar devolve o mesmo lugar.",
    icon: Question,
    group: "organizacao",
    section: "Como usar",
    // SEM sidebar no grupo que rola: a porta no menu é o rodapé, logo abaixo
    // de Configurações (`Sidebar.tsx`). ⌘K e o Inbox vazio também levam aqui.
  },
];

/**
 * Único ponto de decisão de permissão da navegação.
 *
 * É o que dispensa os sete `usePermission()` que o Sidebar chamava em sequência
 * — hooks não rodam em laço condicional, então cada permissão exigia sua linha.
 * Como função pura, um `.filter()` resolve todas.
 */
export function canSee(
  d: NavDestination,
  isPlatformAdmin: boolean,
  role: Role | null,
  concessoes?: readonly string[],
  acesso?: RetratoDeAcesso | null,
): boolean {
  if (isPlatformAdmin) return true;
  const modulo = moduloDoHref(d.href);
  if (modulo && acesso) {
    const ve = podeVerModulo(acesso, modulo, {
      role,
      minRole: d.minRole ?? "viewer",
    });
    if (!ve) return false;
    if (acesso.personalizado && !acesso.responsavel) return true;
  }
  if (role && ROLE_RANK[role] >= ROLE_RANK[d.minRole ?? "viewer"]) return true;
  const precisa = concessaoDoHref(d.href);
  return Boolean(role && precisa && concessoes?.includes(precisa));
}

export type ModulosNoMenu = { catalogo: boolean; diagnostico: boolean };

/** Catálogo nasce desligado. Diagnóstico nasce ligado. */
const MODULOS_DESLIGADOS: ModulosNoMenu = { catalogo: false, diagnostico: true };

function moduloAberto(d: NavDestination, modulos: ModulosNoMenu): boolean {
  if (!d.modulo) return true;
  return modulos[d.modulo] === true;
}

/** Projeção do sidebar: só o uso diário, agrupado, sem grupo vazio. */
export function sidebarGroups(
  isPlatformAdmin: boolean,
  role: Role | null,
  modulos: ModulosNoMenu = MODULOS_DESLIGADOS,
  concessoes?: readonly string[],
  acesso?: RetratoDeAcesso | null,
): Array<{ group: NavGroup; items: NavDestination[] }> {
  return NAV_GROUPS.map((group) => ({
    group,
    items: NAV_DESTINATIONS.filter(
      (d) =>
        d.group === group.id &&
        d.sidebar &&
        canSee(d, isPlatformAdmin, role, concessoes, acesso) &&
        moduloAberto(d, modulos),
    ),
  })).filter((g) => {
    if (g.items.length > 0) return true;
    // Organização tem hub no rodapé — não repetir o grupo vazio na trilha.
    if (g.group.id === GRUPO_NO_RODAPE) return false;
    // Hub só fica se alguma tela do grupo ainda abre. Sem isso, quem não vê
    // assistente, bot nem conhecimento ainda ganhava a porta "IA".
    if (!g.group.hub) return false;
    return NAV_DESTINATIONS.some(
      (d) =>
        d.group === g.group.id &&
        canSee(d, isPlatformAdmin, role, concessoes, acesso) &&
        moduloAberto(d, modulos),
    );
  });
}

/**
 * Projeção do hub: TODAS as telas do grupo — inclusive as que já estão no
 * sidebar. O hub é inventário, não sobra; é onde se descobre o que existe.
 *
 * A ordem das seções é a de primeira aparição no registro, então reordenar a
 * jornada é reordenar o array — não há uma segunda lista para manter em sincronia.
 */
export function hubSections(
  group: NavGroupId,
  isPlatformAdmin: boolean,
  role: Role | null,
  concessoes?: readonly string[],
  acesso?: RetratoDeAcesso | null,
): Array<{ section: string; items: NavDestination[] }> {
  const porSecao = new Map<string, NavDestination[]>();
  for (const d of NAV_DESTINATIONS) {
    if (d.group !== group || !canSee(d, isPlatformAdmin, role, concessoes, acesso)) continue;
    const secao = d.section ?? "";
    const atual = porSecao.get(secao);
    if (atual) atual.push(d);
    else porSecao.set(secao, [d]);
  }
  return [...porSecao.entries()].map(([section, items]) => ({ section, items }));
}

/** Projeção do ⌘K: todo destino visível, do sidebar ou não. */
export function searchable(
  isPlatformAdmin: boolean,
  role: Role | null,
  modulos: ModulosNoMenu = MODULOS_DESLIGADOS,
  concessoes?: readonly string[],
  acesso?: RetratoDeAcesso | null,
): NavDestination[] {
  return NAV_DESTINATIONS.filter(
    (d) => canSee(d, isPlatformAdmin, role, concessoes, acesso) && moduloAberto(d, modulos),
  );
}

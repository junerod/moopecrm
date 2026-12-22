# Inventário de rotas

Base: `bc6ea663`. Porta oficial do tenant: `lib/navigation/registry.ts`.
Páginas em disco: `app/app/**` (63), mais onboarding, admin, público e erros.

Status aparente:

| Valor | Significado |
|---|---|
| operacional | Uso diário do CRM comercial |
| admin | Configuração / plataforma |
| IA avançada | Existe e funciona, público pequeno |
| escondida | Sem item de menu; chega por botão/URL |
| legado | Redirect ou nome antigo |
| stub | Tela existe, capacidade incompleta |
| duplicada/sobreposta | Mesma obrigação em outra tela |

CSV máquina: `routes.csv`.

## Operação

| URL | Título | Menu | Role | Objetivo | Componentes | APIs / dados | Status |
|---|---|---|---|---|---|---|---|
| `/app` | — | — | viewer | Redirect Inbox | — | — | escondida |
| `/app/inicio` | Início | Operação | viewer | Atenção do dia + setup | `HojeOperacional`, `ChecklistPrimeirosPassos` | demandas, counts, at-risk | operacional |
| `/app/inbox` | Caixa de entrada | Operação | viewer | Conversas | `InboxLayout` | conversations, messages | operacional |
| `/app/inbox/[id]` | Conversa | — | viewer | Thread + cockpit comercial + Retrato MOOPE | `BlocoNegocio`, `RetratoMoope` | conversation, demandas, moope-retrato | operacional |
| `/app/kanban` | Funis | Operação | viewer | Lista de funis | `FunisClient` | pipelines | operacional |
| `/app/pipelines/[id]` | Quadro | — | viewer | Kanban + próxima ação | board + card | leads, demandas | operacional |
| `/app/leads/[id]` | Dossiê | — | viewer | Lead completo | lead page | leads, activities | escondida |
| `/app/contacts` | Contatos | Operação | viewer | Pessoas | lista | contacts | operacional |
| `/app/contacts/[id]` | Contato 360 | — | viewer | Ficha + histórico + MOOPE | `Contato360Comercial` | contact, moope-retrato | operacional |
| `/app/agenda` | Agenda | Operação | viewer | Compromissos + obrigações | grade + `ObrigacoesComerciais` | agendamentos, demandas | operacional |
| `/app/campanhas` | Campanhas | Operação | agent | Disparos comerciais | lista + wizard | campanhas | operacional |
| `/app/campanhas/[id]` | Campanha | — | agent | Segmento → preview → resultado | detalhe | campanhas/:id, start, cancel | operacional |
| `/app/radar` | Radar | Operação | viewer | Esfriamento / sem passo | `RiskRadarList` | leads/at-risk | operacional |

## Automação & IA

| URL | Título | Role | Objetivo | Status |
|---|---|---|---|---|
| `/app/ai` | Hub IA | viewer | Inventário do grupo | operacional |
| `/app/ai/agents` | Assistentes IA | manager | Quem atende | operacional |
| `/app/ai/agents/simples` | Wizard leigo | manager | Criar assistente | escondida |
| `/app/ai/agents/new` | Criar avançado | manager | Form técnico | escondida |
| `/app/ai/agents/[id]` | Editar agente | manager | Instruções, tools, RAG | IA avançada |
| `/app/ai/followups` | Automações | manager | Voltar a falar | operacional |
| `/app/ai/followups/[id]` | Fluxo | manager | Detalhe | operacional |
| `/app/ai/knowledge/sources` | Conhecimento | manager | Texto + testar | operacional · upload escondido |
| `/app/ai/memory` | Memória | manager | Org memory (não é pgvector) | IA avançada |
| `/app/ai/skills` | Skills | manager | Ações do agente | IA avançada |
| `/app/ai/routers` | Roteadores | manager | Qual agente pega a conversa | IA avançada |
| `/app/ai/providers` | Provedores | manager | Qual LLM | IA avançada |
| `/app/ai/credentials` | Credenciais | manager | Chaves | admin |
| `/app/ai/cases` | Casos | agent | Atendimentos da IA | IA avançada |
| `/app/ai/inbox` | Alertas | viewer | Decisão humana | operacional |
| `/app/ai/proposals` | Propostas | viewer | Melhorias da IA | escondida |
| `/app/ai/runs` | Execuções | manager | Trace / falha | IA avançada |
| `/app/ai/usage` | Uso e orçamento | manager | Gasto | admin |
| `/app/ai/evolution` | Evolução da IA | manager | Onde erra | IA avançada |

## Integrações

| URL | Título | Role | Status |
|---|---|---|---|
| `/app/connections` | Conexões (QR + Meta) | admin | operacional |
| `/app/integrations/moope` | Integração MOOPE | admin | operacional |
| `/app/integrations/nuvemshop` | Nuvemshop | admin | legado (redirect) |
| `/app/webhooks` | Webhooks | manager | admin |

## Análise e organização

| URL | Título | Role | Status |
|---|---|---|---|
| `/app/metrics` | Desempenho | viewer (KPIs de org: manager) | operacional |
| `/app/audit` | Audit Log | manager | admin |
| `/app/settings` | Configurações | viewer | operacional |
| `/app/settings/business` | Meu Negócio | manager | operacional · sobrepõe Início/checklist |
| `/app/settings/atendimento` | Distribuição | manager | operacional |
| `/app/settings/tenant/pipelines` | Etapas do funil | manager | operacional · sobrepõe Funis no verbo |
| `/app/settings/tenant/agenda` | Tipos de agendamento | viewer | operacional |
| `/app/templates` | Respostas rápidas | viewer | operacional · distinto de HSM Meta |
| `/app/team` | Equipe | viewer | operacional |
| `/app/settings/profile` | Perfil | viewer | operacional |
| `/app/settings/security` | Segurança | viewer | operacional |
| `/app/settings/notifications` | Notificações | viewer | operacional |
| `/app/settings/tenant` | Organização | admin | admin |
| `/app/settings/perfil` | Perfil do negócio | admin | admin |
| `/app/settings/marca` | Marca | admin | admin |
| `/app/settings/billing` | Billing | admin | stub (self-host não cobra SaaS) |
| `/app/settings/api-tokens` | API Tokens | admin | admin |
| `/app/lgpd/requests` | LGPD | admin | admin |
| `/app/manual` | Como usar | viewer | operacional |
| `/app/settings/atualizacao` | Atualização | platform admin | escondida |

## Público, onboarding, admin

| URL | Título | Status |
|---|---|---|
| `/login` (+ mfa, forgot, recovery, reset) | Entrar | operacional |
| `/signup` | Criar conta | operacional |
| `/onboarding/**` | Wizard de instalação | operacional |
| `/team/accept-invite/[token]` | Aceitar convite | operacional |
| `/legal/privacy` · `/legal/terms` | Legal | operacional |
| `/admin/**` | Plataforma (tenants, users, inbox, audit, LGPD, incidents, usage, marca) | admin |
| `/403` `/500` `/503` `/account-suspended` | Erros | operacional |
| `/design` | Vitrine de design | legado / escondida |
| `/vitrine-agenda` | Vitrine pública de agenda | operacional se publicada |

## Sobreposições a vigiar

| Par | Classificação |
|---|---|
| Início × Desempenho | MANTER SEPARADO — um é “minha atenção”, o outro é supervisão |
| Início × Radar | MANTER SEPARADO — teaser vs fila de risco |
| Agenda × próximas ações | MANTER SEPARADO — calendário vs obrigação comercial (mesma `demandas`) |
| Funis × Etapas do funil | MANTER SEPARADO — abrir vs configurar |
| Hub IA × Assistentes | MANTER SEPARADO — inventário vs objeto |
| Conhecimento × sources avançado | UNIFICAR UX — cards avançados estão em `<details>` |
| Respostas rápidas × HSM Meta | MANTER SEPARADO — já foram desambiguados |
| Copilot × sugerir resposta | UNIFICAR UX — dois jeitos de pedir texto |
| Meu Negócio × Início checklist | REDIRECIONAR / unificar setup |

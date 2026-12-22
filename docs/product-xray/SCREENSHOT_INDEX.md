# Índice visual

Capturas em `screenshots/desktop/` (1440×1000 ou equivalente da evidência semeada) e `screenshots/mobile/` (390×844).

O `next dev` do operador está em `:3666` contra `.env.local`. As credenciais e2e apontam para o Supabase local (`:54321`) e o Next 16 recusa um segundo `next dev` no mesmo diretório. Por isso as telas abaixo vêm do tour Playwright já semeado (ux-audit + Mercado Forte 1–3) no mesmo produto/`bc6ea663` — não são telas vazias.

Telas avançadas de IA/admin sem PNG nesta pasta continuam inventariadas em `ROUTES.md`.

| ID | Tela | Rota | Desktop | Mobile | Objetivo | Estado mostrado |
|---|---|---|---|---|---|---|
| 000 | Sidebar / menu | — | `000-sidebar.png` | `000-menu.png` | Navegação | Menu agrupado |
| 001 | Login | `/login` | `001-login.png` | — | Entrar | Formulário |
| 002 | Início | `/app/inicio` | `002-inicio.png` | `002-inicio.png` | Atenção do dia | Hoje operacional com seed |
| 003 | Inbox | `/app/inbox` | `003-inbox.png` | `003-inbox.png` | Lista de conversas | Lista com conversas |
| 004 | Inbox conversa | `/app/inbox` | `004-inbox-conversa.png` | `004-inbox-conversa.png` | Thread | Conversa aberta |
| 004b | Inbox ficha | `/app/inbox` | — | `004b-inbox-ficha.png` | Cockpit no mobile | Dialog ficha |
| 005 | Inbox fila | `/app/inbox` | `005-inbox-fila.png` | — | Sem dono | Fila |
| 006 | Funis | `/app/kanban` | `006-funis.png` | `006-funis.png` | Lista de funis | Funis |
| 007 | Quadro | `/app/pipelines/:id` | `007-kanban.png` | `007-kanban.png` | Kanban | Cards + temperatura |
| 008 | Contatos | `/app/contacts` | `008-contatos.png` | `008-contatos.png` | Pessoas | Lista |
| 009 | Contato 360 | `/app/contacts/:id` | `009-contato-360.png` | — | Ficha + MOOPE | Retrato no 360 |
| 010 | Agenda | `/app/agenda` | `010-agenda.png` | `010-agenda.png` | Compromissos + obrigações | Hoje |
| 011 | Campanhas | `/app/campanhas` | `011-campanhas.png` | `011-campanhas.png` | Disparos | Lista |
| 011b | Campanha template | `/app/campanhas` | `011b-campanha-template.png` | — | Passo mensagem | Template |
| 011c | Campanha preview | `/app/campanhas` | `011c-campanha-preview.png` | — | Revisar | Preview renderizado |
| 012 | Campanha resultado | `/app/campanhas/:id` | `012-campanha-detalhe.png` | — | Métricas | Enviadas/respostas |
| 014 | Desempenho | `/app/metrics` | `014-desempenho.png` | `014-desempenho.png` | Supervisão | Atendimento |
| 014b–d | Desempenho | `/app/metrics` | comercial / atendentes / funil | — | Abas | Seed Bloco 3 |
| 015 | Assistentes | `/app/ai/agents` | `015-assistentes.png` | `015-assistentes.png` | Quem atende | Lista |
| 016 | Automações | `/app/ai/followups` | `016-automacoes.png` | `016-automacoes.png` | Follow-up | Lista / prontas |
| 017 | Conhecimento | `/app/ai/knowledge/sources` | `017-conhecimento.png` | `017-conhecimento.png` | Texto + testar | UX atual (cola) |
| 018 | Hub IA | `/app/ai` | `018-ia-hub.png` | — | Inventário IA | Cards |
| 019 | Conexões | `/app/connections` | `019-conexoes.png` | — | WhatsApp | Sem gerar QR |
| 020 | MOOPE no fluxo | Inbox / 360 | `020-integracao-inbox-moope.png` | `020-moope-cockpit.png` | Retrato | Dado contratual |
| 020b | MOOPE falha | Inbox | `020b-moope-falha-segura.png` | — | Fail-closed | Sem dado inventado |
| 021 | Meu Negócio | `/app/settings/business` | `021-meu-negocio.png` | `021-meu-negocio.png` | Setup | Cards |
| 022 | Configurações | `/app/settings` | `022-configuracoes.png` | — | Hub org | Seções |
| 023 | Equipe | `/app/team` | `023-equipe.png` | — | Membros | Lista |
| 024 | Etapas do funil | `/app/settings/tenant/pipelines` | `024-etapas-funil.png` | — | Configurar colunas | Editor |
| 025 | Respostas rápidas | `/app/templates` | `025-respostas-rapidas.png` | — | Scripts | Lista |
| 039 | Distribuição | `/app/settings/atendimento` | `039-distribuicao.png` | — | Rodízio + AI_MODE | Form |
| 049 | Assistente simples | `/app/ai/agents/simples` | `049-assistente-simples.png` | — | Wizard leigo | Criar |

**Não capturado de propósito:** tela de QR em geração, WhatsApp real, admin de plataforma (fora do tenant).

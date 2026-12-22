# MOOPE CRM — índice de screenshots da auditoria visual

Data da captura: 2026-09-11. Ambiente: app local `http://127.0.0.1:3010`, org `E2E Test Org`, **não produção**.

Caminhos relativos a `docs/ux-audit/`.

| Tela | Desktop | Mobile | Observação |
|---|---|---|---|
| Login | [screenshots/01-login/login-desktop-1440.png](screenshots/01-login/login-desktop-1440.png) | — | 1440×900. Primeira impressão mais limpa do produto. `login-apos-entrar.png` é sobra de captura falha em `:3001` — ignorar. |
| Início | [screenshots/02-inicio/inicio-desktop-1440.png](screenshots/02-inicio/inicio-desktop-1440.png) · [inicio-notebook-1280.png](screenshots/02-inicio/inicio-notebook-1280.png) | [screenshots/13-mobile/inicio-mobile.png](screenshots/13-mobile/inicio-mobile.png) | Checklist de setup, não home operacional. |
| Hub de IA | [screenshots/02-inicio/hub-ia-desktop-1440.png](screenshots/02-inicio/hub-ia-desktop-1440.png) | — | Catálogo de 12+ destinos técnicos. |
| Inbox — Fila | [screenshots/03-inbox/inbox-lista-desktop-1440.png](screenshots/03-inbox/inbox-lista-desktop-1440.png) | [screenshots/13-mobile/inbox-mobile-lista.png](screenshots/13-mobile/inbox-mobile-lista.png) | Default. Nomes = “Assistente IA” + telefone. |
| Inbox — Minhas | [screenshots/03-inbox/inbox-minhas-desktop-1440.png](screenshots/03-inbox/inbox-minhas-desktop-1440.png) | — | Marina, Carlos, TEC Paulo, Auto Locação. |
| Inbox — conversa vazia | [screenshots/03-inbox/inbox-conversa-desktop-1440.png](screenshots/03-inbox/inbox-conversa-desktop-1440.png) | [screenshots/13-mobile/inbox-mobile-conversa.png](screenshots/13-mobile/inbox-mobile-conversa.png) | Thread “Off…” sem mensagens. |
| Inbox — Marina | [screenshots/03-inbox/inbox-marina-desktop-1440.png](screenshots/03-inbox/inbox-marina-desktop-1440.png) · [inbox-notebook-1280.png](screenshots/03-inbox/inbox-notebook-1280.png) | — | Thread realista + sopa de botões no cabeçalho. |
| Cockpit / Ficha | [screenshots/04-cockpit/inbox-cockpit-desktop.png](screenshots/04-cockpit/inbox-cockpit-desktop.png) · [inbox-cockpit-marina.png](screenshots/04-cockpit/inbox-cockpit-marina.png) | [screenshots/13-mobile/inbox-mobile-ficha.png](screenshots/13-mobile/inbox-mobile-ficha.png) | Desktop: IA acima do negócio. Mobile: negócio primeiro — melhor. |
| Funis | [screenshots/05-funis/funis-lista-desktop-1440.png](screenshots/05-funis/funis-lista-desktop-1440.png) · [funis-notebook-1280.png](screenshots/05-funis/funis-notebook-1280.png) | [screenshots/13-mobile/funis-mobile.png](screenshots/13-mobile/funis-mobile.png) | Um funil: **Pedidos** (não COMERCIAL MOOPE nesta org). |
| Kanban | [screenshots/06-kanban/kanban-quadro-desktop-1440.png](screenshots/06-kanban/kanban-quadro-desktop-1440.png) | [screenshots/13-mobile/kanban-mobile.png](screenshots/13-mobile/kanban-mobile.png) | Cards e2e + Marina. Mobile = uma coluna + CTA gigante. |
| Card / drawer | [screenshots/06-kanban/kanban-card-aberto-desktop.png](screenshots/06-kanban/kanban-card-aberto-desktop.png) | — | Slide-over com dados do negócio. |
| Dossiê / Inbox do card | [screenshots/06-kanban/dossie-desktop-1440.png](screenshots/06-kanban/dossie-desktop-1440.png) | — | Clique no card abriu Inbox + Negócio, não dossiê 360. |
| Contatos | [screenshots/07-contatos/contatos-lista-desktop-1440.png](screenshots/07-contatos/contatos-lista-desktop-1440.png) | [screenshots/13-mobile/contatos-mobile.png](screenshots/13-mobile/contatos-mobile.png) | Tabela administrativa. Mobile corta colunas. |
| Ficha de contato | [screenshots/07-contatos/contato-ficha-desktop-1440.png](screenshots/07-contatos/contato-ficha-desktop-1440.png) | — | Grade rótulo/valor. Nome e2e. |
| Conhecimento | [screenshots/08-conhecimento/conhecimento-desktop-1440.png](screenshots/08-conhecimento/conhecimento-desktop-1440.png) | [screenshots/13-mobile/conhecimento-mobile.png](screenshots/13-mobile/conhecimento-mobile.png) | Form + chips + testar. Modal “adicionar” não capturado. |
| Assistentes | [screenshots/09-assistentes/assistentes-lista-desktop-1440.png](screenshots/09-assistentes/assistentes-lista-desktop-1440.png) | [screenshots/13-mobile/assistentes-mobile.png](screenshots/13-mobile/assistentes-mobile.png) | Cards com `archived` / rascunho. |
| Criar assistente | [screenshots/09-assistentes/assistente-criar-desktop.png](screenshots/09-assistentes/assistente-criar-desktop.png) | — | **403** em `/app/ai/agents/new` como manager. |
| Assistente simples | [screenshots/09-assistentes/assistente-simples-desktop.png](screenshots/09-assistentes/assistente-simples-desktop.png) | — | Superfície de edição. |
| “Modo de IA” | [screenshots/09-assistentes/modo-ia-desktop.png](screenshots/09-assistentes/modo-ia-desktop.png) | — | Na prática: Distribuição de atendimento (rota errada do tour). |
| Automações | [screenshots/10-automacoes/automacoes-desktop-1440.png](screenshots/10-automacoes/automacoes-desktop-1440.png) | [screenshots/13-mobile/automacoes-mobile.png](screenshots/13-mobile/automacoes-mobile.png) | Visão geral. |
| Automações — Prontas | [screenshots/10-automacoes/automacoes-prontas-desktop.png](screenshots/10-automacoes/automacoes-prontas-desktop.png) | — | Melhor tela de IA comercial do tour. |
| Automações — Minhas | [screenshots/10-automacoes/automacoes-minhas-desktop.png](screenshots/10-automacoes/automacoes-minhas-desktop.png) | — | Nomes e2e (Fileviewer, Classify…). |
| Automações — Avançado | [screenshots/10-automacoes/automacoes-avancado-desktop.png](screenshots/10-automacoes/automacoes-avancado-desktop.png) | — | Superfície técnica. |
| Meu Negócio | [screenshots/11-meu-negocio/meu-negocio-desktop-1440.png](screenshots/11-meu-negocio/meu-negocio-desktop-1440.png) | [screenshots/13-mobile/meu-negocio-mobile.png](screenshots/13-mobile/meu-negocio-mobile.png) | Cards de status Configurado / Não configurado. |
| Configurações | [screenshots/12-configuracoes/config-hub-desktop-1440.png](screenshots/12-configuracoes/config-hub-desktop-1440.png) | — | Hub em cards — uma das telas mais coerentes. |
| WhatsApp (rota tentada) | [screenshots/12-configuracoes/whatsapp-desktop.png](screenshots/12-configuracoes/whatsapp-desktop.png) | — | **403** em URL tentada. QR **não** gerado. |
| Equipe | [screenshots/12-configuracoes/equipe-desktop.png](screenshots/12-configuracoes/equipe-desktop.png) | — | Lista de membros. |
| Etapas do funil | [screenshots/12-configuracoes/etapas-funil-desktop.png](screenshots/12-configuracoes/etapas-funil-desktop.png) | — | Configuração de estágios. |

**Não capturado nesta rodada:** viewport 768×1024; funil “COMERCIAL MOOPE” (esta org só tem Pedidos); wizard real de modo de IA; modal de adicionar conhecimento; estados ganho/perdido explícitos no quadro.

**Resoluções usadas:** 1440×900 (desktop), 1280×800 (notebook, subset), 390×844 (mobile).

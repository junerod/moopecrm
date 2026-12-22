# Sitemap — MOOPE CRM

Fonte: `lib/navigation/registry.ts` (porta oficial do tenant) + páginas em
`app/app/**`, `app/onboarding/**`, `app/admin/**` e rotas públicas.

```
MOOPE CRM
|
+-- Público
|   +-- /login (+ MFA, forgot, recovery, reset)
|   +-- /signup
|   +-- /team/accept-invite/:token
|   +-- /legal/privacy · /legal/terms
|
+-- Onboarding (primeira instalação)
|   +-- /onboarding · welcome · connect-whatsapp · funil
|   +-- setup-ai · quem-atende · follow-up · invite-team
|   +-- connect-nuvemshop · testar · done
|
+-- Operação (sidebar)
|   +-- Início                  /app/inicio
|   +-- Caixa de entrada        /app/inbox  (+ /app/inbox/:id)
|   +-- Funis                   /app/kanban  → quadro /app/pipelines/:id
|   +-- Contatos                /app/contacts  → /app/contacts/:id
|   +-- Agenda                  /app/agenda
|   +-- Campanhas               /app/campanhas  → /app/campanhas/:id
|   +-- Radar                   /app/radar
|
+-- Automação & IA
|   +-- Hub IA                  /app/ai
|   +-- Assistentes IA          /app/ai/agents  (+ new, simples, :id)
|   +-- Automações              /app/ai/followups  (+ :id, enrollments)
|   +-- Conhecimento            /app/ai/knowledge/sources
|   +-- Memória · Skills · Roteadores · Provedores · Credenciais
|   +-- Casos · Alertas · Propostas · Execuções · Uso
|
+-- Integrações
|   +-- Conexões                /app/connections  (QR + Meta oficial)
|   +-- Integração MOOPE        /app/integrations/moope
|   +-- Webhooks                /app/webhooks  (hub Configurações)
|
+-- Análise
|   +-- Desempenho              /app/metrics
|   +-- Evolução da IA          /app/ai/evolution
|   +-- Audit Log               /app/audit
|
+-- Organização (hub Configurações + rodapé)
|   +-- Meu Negócio · Equipe · Distribuição · Etapas do funil
|   +-- Tipos de agendamento · Perfil · Segurança · Notificações
|   +-- Organização · Marca · Perfil do negócio · Billing
|   +-- LGPD · API Tokens · Respostas rápidas · Como usar
|
+-- Admin de plataforma         /admin/**
    +-- dashboard · tenants · users · inbox · audit
    +-- lgpd · incidents · usage · marca · platform-admins
```

Diagrama: `SITEMAP.png` / `SITEMAP.mmd`.

## Hubs

- `/app/ai` — inventário do grupo Automação & IA
- `/app/settings` — inventário do grupo Organização
- `/app` — redirect para `/app/inbox` (não é tela)

## Redirects / legado

| URL | Destino |
|---|---|
| `/app` | `/app/inbox` |
| `/app/settings/tenant/whatsapp` | `/app/connections` |
| `/app/settings/canal-oficial` | `/app/connections?aba=oficial` |
| `/app/settings/templates` | `/app/connections?aba=oficial&sub=templates` |
| `/app/integrations/nuvemshop` | Integração MOOPE |

## Fora do menu do tenant

`/app/ai/agents/new`, `/app/ai/agents/simples`, `/app/team/invite`,
`/app/settings/atualizacao` (só platform admin, porta = rodapé de versão),
`/app/leads/:id` (dossiê, aberto a partir do quadro/inbox).

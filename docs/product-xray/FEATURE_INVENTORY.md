# Feature inventory

Legenda de maturidade: **maduro** · **piloto** · **parcial** · **escondido** · **stub**.

## Atendimento

| Feature | Backend | UI | Menu | Role | Status | Maturidade | Tela |
|---|---|---|---|---|---|---|---|
| Inbox / thread | sim | sim | sim | viewer | operacional | maduro | `/app/inbox` |
| Fila / unassigned | sim | sim | sim | viewer | operacional | maduro | Inbox |
| Claim / transferência | sim | sim | — | agent | operacional | maduro | Inbox |
| Collision warning | sim | sim | — | agent | operacional | maduro | Inbox |
| Nota interna | sim | sim | — | agent | operacional | maduro | Inbox |
| Respostas rápidas / slash | sim | sim | sim | viewer | operacional | maduro | `/app/templates` |
| HSM / janela 24h | sim | sim | via Conexões | admin | operacional | maduro | Conexões |
| Round-robin + carga | sim | sim | sim | manager | operacional | maduro | Distribuição |
| Escopo do agente | sim | sim | sim | manager | operacional | maduro | Distribuição |
| Devolver à IA | sim | sim | — | agent | operacional | maduro | Inbox |
| Typing / presença | não | não | — | — | — | stub | — |

## CRM

| Feature | Backend | UI | Menu | Role | Status | Maturidade | Tela |
|---|---|---|---|---|---|---|---|
| Funis / estágios | sim | sim | sim | viewer / manager | operacional | maduro | Funis + Etapas |
| Kanban + temperatura | sim | sim | sim | viewer | operacional | maduro | quadro |
| Próxima ação (`demandas`) | sim | sim | — | agent | operacional | maduro | Inbox, Kanban, Agenda, Início |
| Nascimento de lead | sim | sim | — | — | automático | maduro | inbound |
| Won / lost + motivo | sim | sim | — | agent | operacional | maduro | quadro / dossiê |
| Contato 360 | sim | sim | sim | viewer | operacional | maduro | `/app/contacts/:id` |
| Radar de risco | sim | sim | sim | viewer | operacional | maduro | `/app/radar` |
| Forecast avançado | não | não | — | — | — | — | — |

## Agenda

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Grade de compromissos | sim | sim | sim | viewer | maduro | `/app/agenda` |
| Obrigações comerciais | sim | sim | — | agent | maduro | Agenda (mesma `demandas`) |
| Tipos de evento | sim | sim | hub | viewer | maduro | Tipos de agendamento |
| Alerta WhatsApp interno | sim | sim | hub | agent | piloto | Notificações |
| Google Calendar | env opcional | parcial | — | — | parcial | — |

## Campanha

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Segmento + preview + mock send | sim | sim | sim | agent ver / manager enviar | piloto | `/app/campanhas` |
| Opt-out / consent fail-closed | sim | sim | — | — | maduro | motor |
| Worker + pacing + cancel | sim | sim | — | manager | piloto | cron campaign-dispatch |
| Atribuição de resposta | sim | parcial | — | — | piloto | Inbox + recipients |
| Envio WhatsApp real | adapters existem | UI não liga QR | — | — | residual operacional | certificação separada |

## Automação

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Follow-up / voltar a falar | sim | sim | sim | manager | maduro | Automações |
| Automation rules / runs | sim | parcial | — | manager | maduro | Automações avançado |
| Webhooks egress | sim | sim | hub | manager | maduro | Webhooks |

## IA

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Copilot (sugerir) | sim | sim | — | agent | maduro | Inbox |
| CONTROLLED (confirma) | sim | sim | — | agent | maduro | Inbox + policy |
| AUTONOMOUS | sim | sim | hub | manager | maduro · campanha bloqueada | Distribuição |
| Assistentes | sim | sim | sim | manager | maduro | Assistentes |
| Action Policy | sim | parcial | — | manager | maduro | editor do agente |
| Before-send guard | sim | — | — | — | maduro | runtime |
| Alertas / propostas / runs | sim | sim | hub | varia | parcial | IA hub |

## Knowledge / RAG

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Texto/FAQ + testar | sim | sim | sim | manager | maduro | Conhecimento |
| Chunk + embed + pgvector | sim | — | — | — | maduro | worker |
| Citation | sim | sim | — | agent | maduro | Inbox |
| Upload PDF | sim | não | — | manager | escondido | API |
| Conversas → RAG | sim | não | — | agent | escondido | cron |
| Catálogo Nuvemshop → RAG | sim | não | — | — | escondido | indexer |
| DOCX/URL/OCR | não | não | — | — | — | — |

## MCP

| Feature | Backend | UI | Menu | Role | Maturidade |
|---|---|---|---|---|---|
| Tools CRM (contato, lead, conversa, fila, agenda…) | sim | config no agente | Skills | manager | maduro |
| Tools MOOPE leitura (`moope_*`) | sim | retrato no cockpit | — | agent | piloto |
| MCP write genérico na Gestão | não | — | — | — | proibido nesta fase |
| Disparo de campanha via Copilot | deny | — | — | — | bloqueado |

## Integrações

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| WAHA QR | sim | sim | sim | admin | maduro | Conexões |
| Meta Cloud API + HSM | sim | sim | aba | admin | maduro | Conexões |
| Zernio | adapter | via capabilities | — | admin | parcial | Conexões |
| Twilio | adapter | se configurado | — | admin | parcial | env |
| MOOPE Gestão | HTTP + MCP | sim | sim | admin / agent | piloto | Integração + retrato |
| Nuvemshop | sim | redirect | — | admin | legado | — |

## Admin

| Feature | Backend | UI | Menu | Role | Maturidade | Tela |
|---|---|---|---|---|---|---|
| Equipe / convite / RBAC | sim | sim | hub | manager | maduro | Equipe |
| MFA opcional | sim | sim | hub | viewer | maduro | Segurança |
| LGPD export/redact | sim | sim | hub | admin | maduro | LGPD |
| Audit log | sim | sim | hub | manager | maduro | Audit |
| Marca / white-label | sim | sim | hub | admin | maduro | Marca |
| Billing SaaS | não | tela | hub | admin | stub | Billing |
| Admin plataforma | sim | sim | `/admin` | platform admin | maduro | `/admin` |

# MOOPE CRM — Etapa 3A: auditoria para CRM genérico + Ready Models + wizard

**Data:** 2026-09-07  
**Tipo:** auditoria. Sem implementação. Sem migration. Sem alteração de runtime. Sem push.  
**Commit-base da fundação (não reabrir):** `851fa447d10837695abd0865f23bf928a1fa4517`  
**Mensagem:** `feat: fundação de copiloto e automação controlada com comando humano`

Marcação usada neste relatório:

- **CONFIRMADO** — lido no código ou no schema.
- **INFERIDO** — conclusão de engenharia a partir do que está confirmado; não é regra de produto nova.

---

## 1. Resumo executivo

O MOOPE CRM **já é um core genérico** com Inbox, leads, funil, automações, follow-up, RAG, Copilot, AI_MODE e Action Policy. O que falta para “escolher o tipo de negócio e começar a atender” **não é outro CRM**. É transformar o que já existe — wizard + pacotes de funil + perfil extra — numa **definição de modelo** que **copia configuração para o tenant** e some com `if (id === "locadora")`.

A espinha já está no repositório:

| Peça | Onde vive hoje | Papel |
|---|---|---|
| Wizard | `lib/onboarding/passos.ts` + `app/onboarding/` | 6 passos visíveis |
| Ramos | `lib/onboarding/ramo-do-negocio.ts` | 3 portas: locadora / advocacia / outros |
| Pacotes de funil | `lib/onboarding/pacotes-de-funil.ts` | 9 quadros prontos em TypeScript |
| Instalador | `lib/onboarding/aplicar-perfil.ts` | copia quadro + grava `settings.perfil_do_negocio` |
| Extras de nicho | `perfil-locadora.ts` / `perfil-advocacia.ts` | 2º funil, campos, vocabulário, motivos |
| Reaplicar depois | `/app/settings/perfil` | troca de perfil sem apagar funil com card |

O anti-padrão que a Etapa 3A proíbe **já existe no instalador**, não no runtime de envio:

```73:77:lib/onboarding/aplicar-perfil.ts
  if (id === "locadora") {
    await aplicarPerfilLocadora(admin, orgId);
  } else if (id === "advocacia") {
    await aplicarPerfilAdvocacia(admin, orgId);
  }
```

O conector MOOPE também **instala locadora por código** (`lib/moope/provisionar.ts` chama `aplicarPerfilLocadora` e grava `ai_mode: "off"`).

Respostas finais (justificadas nas seções 10, 17, 5, 25):

| Pergunta | Resposta |
|---|---|
| READY MODELS PODE SER CONSTRUÍDO SOBRE O CORE ATUAL | **SIM** |
| PRECISA CRIAR NOVA ENGINE DE AUTOMAÇÃO | **NÃO** |
| PRECISA CRIAR NOVO RAG | **NÃO** |
| PRECISA CRIAR NOVO CRM/DEALS | **NÃO** |
| SIMPLE MODE PODE SER CONSTRUÍDO SEM DUPLICAR O CORE | **SIM** |

---

## 2. Arquitetura encontrada

```
CORE GENÉRICO (runtime)
  Inbox · conversations · messages · contacts
  crm_leads · crm_pipelines · crm_stages
  automation_rules + event_log
  followup_* + cron_jobs(followup_turn)
  AI_MODE + Action Policy + send gate + comando humano
  RAG (ai_knowledge_sources + chunks + retrieve_top_k_chunks)
  Copilot (copilot_turn, envelope único)
  MCP/tools (catálogo; tools de locadora são connector, não if no send)

+ DEFINIÇÃO (hoje: TypeScript, não tabela)
  PACOTES (funil)
  perfil-locadora / perfil-advocacia (extras)
  RAMOS_DO_NEGOCIO (3 portas)

+ CÓPIA NO TENANT
  pipelines/stages reais
  pipeline.settings.fields / lost_reasons / vocabulary
  organizations.settings.perfil_do_negocio = { id, aplicado_em }
  (MOOPE: settings.moope + ai_mode off)

= EXPERIÊNCIA DO CLIENTE
```

O runtime de envio **não** ramifica por segmento. O que ramifica é o **instalador**. A evolução correta é: definição de modelo → instalador genérico → tenant edita. Não é `if (businessType)` em `before-send`, `inbound-turn` ou `copilot_turn`.

Há um segundo funil legado, **1:1 com contato**, que **não** deve virar Ready Model:

- `lead_state` + `lead_state_transitions` — `unique (organization_id, contact_id)`, estágios fixos (`new`…`won`/`lost`).
- `crm_leads` é a oportunidade: o schema permite N leads por contato; a ingestão (`garantirLeadDaConversa`) reusa **1 aberto** e só abre outro depois de won/lost.

**CONFIRMADO:** `lib/leads/active-lead.ts` documenta os dois mundos e resolve o negócio aberto mais recente, preferindo o pipeline default.

---

## 3. Onboarding

### Como a organização nasce

**CONFIRMADO** — cinco caminhos. Só o MOOPE e os scripts de vertical aplicam perfil completo.

1. **Signup self-service** — `ensureTenantForUser` (`lib/auth/provision.ts`):
   - INSERT em `organizations` com `status: active`, `onboarded_at` null, `settings: { ai_mode: "off" }`.
   - Membership `admin`. Idempotente se o usuário já tem org.
2. **Admin de plataforma** — `POST /api/v1/admin/tenants`: `ai_mode: off`, `onboarded_at` null.
3. **Install / bootstrap** — `install.sh` (SQL) e `scripts/bootstrap-owner.ts` (paralelos; o kit **não** chama o TS).
4. **Provisionamento MOOPE** — `lib/moope/provisionar.ts`:
   - INSERT com `onboarded_at` já preenchido (pula o wizard).
   - `settings.ai_mode = "off"`, `settings.moope.partner_tenant_id`.
   - Chama `aplicarPerfilLocadora` + `garantirAgenteAtendimentoLocadora` (publicado só se houver canal).
5. **Scripts de prova** — `scripts/provisionar-locadora.ts`, `provisionar-escritorio-advocacia.ts`.

Triggers no INSERT da org (além do funil **Pedidos**): `fn_seed_org_llm_defaults` (`settings.llm`) e `fn_semear_tipos_de_agendamento_na_org_nova`. Progresso do wizard vive em `organizations.onboarding_state`. Gate: `app/app/layout.tsx` redireciona a `/onboarding` se `onboarded_at` é null.

### Defaults / bootstrap / seed

| Peça | Existe? | Onde |
|---|---|---|
| Trigger de pipeline default | SIM | `fn_seed_default_pipeline_for_org` — funil **Pedidos** (Carrinho abandonado → Cancelado) |
| `settingsDeOrganizacaoNova` | SIM | `lib/schemas/settings.ts` — força `ai_mode: off` |
| Bootstrap de dono da instalação | SIM | `scripts/bootstrap-owner.ts` (não é tenant de cliente) |
| Wizard UI | SIM | `app/onboarding/` |
| Checklist / passos | SIM | `lib/onboarding/passos.ts` |
| `setup_complete` | NÃO com esse nome | equivalente: `organizations.onboarded_at` |
| Evento de prontidão | SIM | `tenant.onboarded` + audit `onboarding.completed` (`finishOnboarding.ts`) |
| Reaplicar perfil | SIM | `/app/settings/perfil` (admin) |

### Passos visíveis do wizard hoje

Ordem em `PASSOS` (`existe: () => false` some da UI):

1. `welcome` — “Seu negócio” (ramo + texto)
2. `connect-whatsapp` — “WhatsApp”
3. `connect-nuvemshop` — **oculto**
4. `setup-ai` — “Agente de IA” (cria e tenta publicar agente)
5. `funil` — “O funil” (escolhe/aplica pacote)
6. `testar` — “Testar o agente”
7. `invite-team` — “Seu time”

Tensão de produto **CONFIRMADA:** org nova nasce com `ai_mode: off`, mas o wizard ainda trata o agente publicado como peça central. A fundação não quer IA assumindo atendimento sem escolha.

**CONFIRMADO:** escolher locadora/advocacia no `welcome` **não** aplica o perfil completo. `acceptWelcome` só grava `o_que_faz`. O passo `funil` chama `montarQuadro` (um quadro via `PACOTES` / IA). O 2º funil, campos e vocabulário só entram por `aplicarPerfilDoNegocio` em **Configurações › Perfil**, MOOPE ou script.

### Onde o Ready Model deve instalar

Ponto correto **CONFIRMADO**:

1. **Primário no self-host:** no passo do funil (ou imediatamente após o ramo conhecido) — hoje só reshape o default; 3B deve chamar o instalador genérico aqui.
2. **Secundário:** `/app/settings/perfil` (já aplica perfil completo).
3. **Conector MOOPE:** `provisionar.ts` deve chamar o **mesmo instalador**, não `aplicarPerfilLocadora` direto.
4. **Não** no `finishOnboarding` (só carimba `onboarded_at`).

Não criar um segundo wizard. Evoluir este.

---

## 4. CRM / leads

`crm_leads` **já é a oportunidade**. Não criar `deals`.

Campos relevantes **CONFIRMADOS** (`createLeadSchema`, schema, `active-lead.ts`):

- `pipeline_id`, `stage_id`, `status` (open / won / lost — vocabulário TS + CHECK onde existe)
- `contact_id` nullable
- `owner_user_id` / `owner_agent_id` (os dois juntos = 422)
- `value_cents` + `currency`
- `tags text[]`
- `custom_fields` (server-managed no create)
- `source` + `external_id` — unique parcial `(organization_id, source, external_id)` quando `external_id` not null
- `position_in_stage numeric` (fractional indexing)
- `expected_close_date`

Relação com conversa: via `contact_id`. Não há FK obrigatória lead↔conversation. O schema **permite** vários abertos; a ingestão (`lib/leads/nascimento-do-lead.ts`) recusa segundo aberto (`ja_existe`). Se coexistirem, `resolveActiveLeadForContact` prefere o pipeline default e recusa empate (`ambiguous_open_leads`).

Duplicação: unique parcial `(organization_id, source, external_id)`. Move **cross-pipeline** é proibido (`pipeline_immutable_use_clone`); clone de lead **não existe**.

Ganho / perda:

- API `POST /api/v1/leads/[id]/win` e `/lose`
- `loseLeadSchema` exige `lost_reason`
- Trigger `fn_validate_lost_reason_required`
- Motivos canônicos + `pipeline.settings.lost_reasons`. `lost_reasons_extra` da org **não entra no trigger**

Mover stage:

- Humano: `POST /api/v1/leads/[id]/move` (Kanban)
- Automação: ação `create_or_move_lead`
- IA: tool `crm_move_lead_stage` + Action Policy (`move_lead_stage` → REQUIRE_CONFIRMATION em CONTROLLED)

---

## 5. Pipelines / stages

| Pergunta | Resposta |
|---|---|
| Como cria pipeline hoje? | INSERT tenant-aware; UI em `/app/settings/tenant/pipelines` |
| Como cria stages? | INSERT em `crm_stages`; edição em `lib/leads/stage-editing.ts` |
| Pipeline default? | SIM — `is_default`; unique parcial `uniq_crm_pipelines_org_default` |
| Seed na org nova? | SIM — funil **Pedidos** (e-commerce). É o que o Ready Model deve **substituir**, não conviver como verdade |
| Clone/duplicate? | **PARCIAL** — `fn_aplicar_quadro_do_onboarding` reescreve o default se não há negócios; senão cria quadro novo e promove a default. Não há “duplicar pipeline” genérico na UI |
| Template? | SIM, em TypeScript: `PACOTES` + perfis extras. **Não** há tabela `ready_models` |
| Vocabulary? | SIM — `pipeline.vocabulary` (lead/deal/won/lost) |

Won/lost são **flags de stage** (`is_won` / `is_lost`), não entidades separadas.

---

## 6. Fields (campos dinâmicos)

O mecanismo **já existe** e é o veículo certo para Ready Models.

**Onde persiste:** `crm_pipelines.settings.fields` (jsonb). Schema Zod `customFieldSchema` em `lib/schemas/settings.ts`:

- tipos: text, textarea, number, date, select, multiselect, boolean, email, phone, url
- máx. 50 campos
- `key` `[a-z][a-z0-9_]*`, label, required, options

**Valores:** `crm_leads.custom_fields`.

**UI de definição:** JSON do funil em `/app/settings/tenant/pipelines` (`updatePipelineConfig`).  
**UI de valor no lead:** `CustomFieldsEditor.tsx` existe e está **“NOT WIRED to any page yet”**.  
**PATCH REST/MCP do lead:** **não** atualiza `custom_fields` (`updateLeadSchema` omite o campo). Create via webhook/automação aceita jsonb.

**Filtro / busca:** **PARCIAL** — tags e stage filtram; busca full-text de custom field **não** é caminho quente documentado.

**RLS:** pipeline e lead são tenant-aware. Service role nos handlers continua obrigado a filtrar `organization_id`.

**Contato:** `contacts` tem colunas fixas + `tags text[]`. Proposta de campo de contato existe como tool `crm_propose_contact_field` (não é o mesmo schema de pipeline).

**Conversa:** metadata de conversa + `canonical_conversation_tags` em `organizations.settings`.

**Veredito:** não precisa de migration por segmento. Locação/advocacia/comercial = listas diferentes no **mesmo** `settings.fields`.

Gap real: o Copilot extrai `extractedFields` aberto, **sem** receber a lista de keys do pipeline (**CONFIRMADO** em `gerar.ts` — prompt fixo, sem fields do tenant).

---

## 7. Tags

Três superfícies, sem tabela `tags`:

| Superfície | Persistência | Isolamento | UI |
|---|---|---|---|
| Contato | `contacts.tags text[]` | org via RLS | Inbox / contacts |
| Lead | `crm_leads.tags text[]` | org via RLS | Kanban / lead |
| Conversa | tags canônicas em `organizations.settings.canonical_conversation_tags` (máx. 50, lowercase) | org | Inbox |

Cores: **NÃO** no schema de tag (string). **INFERIDO:** cor não bloqueia Ready Model.

Automações: trigger `lead.tag_added` / `contact.tag_added`; ação `add_tag`.

Ready Model **pode** semear tags via `pipeline.settings.canonical_tags` (já feito em locadora/advocacia: `atraso`, `frota`, `urgente`…) e via `canonical_conversation_tags`. Sem schema novo.

---

## 8. Tasks / activities

Não há tabela `tasks` genérica.

O que existe e deve ser reusado:

| Necessidade futura | Peça atual | Notas |
|---|---|---|
| Timeline | `crm_lead_activities` (polimórfica, `lead_id` NOT NULL) | comando, follow-up, movimento |
| “Retornar cliente amanhã” | `cron_jobs` kind `at` / `job_kind=followup_turn` + `followup_enrollments` | `lib/followup/retorno.ts` |
| “Solicitar documentos” / reunião | `calendar_appointments` + `calendar_event_types` | advocacia já instala tipos (Consulta, Audiência, Prazo) |
| Fila do agente | `agent_inbox_items` | handoff, stuck send — não é tarefa do humano |
| Action Policy `create_task` | nome na allowlist | **não** há action de automação `create_task` |

**Veredito:** não criar sistema paralelo de tasks. Ready Model deve: (a) tipos de agenda; (b) enrollments/retornos; (c) se 3B precisar de “tarefa humana simples”, estender activity + agenda — **P2**, não P0.

---

## 9. Follow-up

Motor **completo e determinístico** (dois eixos):

1. **Fluxo de follow-up** — `followup_flow_versions` / `followup_flow_pointers` / `followup_enrollments` / `followup_enrollment_events`. Tick via `fn_claim_due_followup_enrollments`. UI: `/app/ai/followups`.
2. **Retorno one-shot** — `cron_jobs` (`followup_turn`). Capacidade MCP `crm_schedule_followup` / `crm_cancel_followup`.

Reatividade **CONFIRMADA** (`lib/followup/reactivity.ts`):

| Evento | Efeito |
|---|---|
| `message.received` + opt-out | cancela (`opted_out`) |
| inbound + `cancel_on_reply` | cancela (`replied`) |
| inbound sem cancel | acorda (`inbound_woke`) |
| `ai.handoff_triggered` | `handoff_policy`: pause / cancel / allow |
| `ai.handoff_resolved` | resume `paused_handoff` + grace 30 min |

Human takeover / comando: last-second gate + `jobFoiInvalidado` / `last_error` no `followup-turn`. Canal arquivado não envia.

AI_MODE: envio automático do follow-up conversacional passa pelo mesmo send gate e pela política de execução. Follow-up **não** é exceção `operational_moope`.

Parametrizável por tenant: SIM (flows, pointers, `trigger_config`, janela). Instalável por Ready Model: SIM — inserir flow/pointer/regra, não criar engine. Editável depois: SIM (`/app/ai/followups`).

Ganho/perdido/closed/blocked: **não há cancel automático em won/lost** salvo o fluxo ter `condition` em `lead_stage` ou o tenant usar `stage_change`. Reagem a inbound, opt-out, handoff e `ai.case_closed`. Gatilho `conversation_end` está no schema e **não está implementado**.

O follow-up **já é um grafo** (nós `trigger` / `wait` / `condition` / `ai_classify` / `action` / `end` em `lib/followup/graph-schema.ts`), distinto das regras planas de automação. UI `/app/ai/followups`. Um enrollment vivo por contato (`idx_followup_enrollments_one_live`). Triggers automáticos exigem agente publicado com `followup.enabled` (`agent-followup-gate.ts`).

---

## 10. Automation engine

**PRECISAMOS CRIAR NOVO AUTOMATION ENGINE? NÃO**

Motor atual: `lib/automation/` consome `event_log`, avalia `automation_rules`, executa actions registradas. UI em `/app/webhooks` (aba de regras — `RulesTab` / `RuleEditor`). Sem DSL visual de branch/node. Linear: trigger → conditions AND → actions. Wait = `postponeUntil` na action de WhatsApp (janela/throttle), não um node `wait` genérico.

### Triggers (entity kind esperado)

| Identificador | Entity | Função |
|---|---|---|
| `lead.created` | `crm_lead` | lead nasceu |
| `lead.stage_changed` | `crm_lead` | mudou etapa |
| `lead.tag_added` | `crm_lead` | tag no lead |
| `contact.tag_added` | `contact` | tag no contato |
| `message.received` | `message` | inbound |

### Conditions

AND de `{ field, op: eq\|neq\|contains, value }`. Configurável por tenant. UI existe.

### Actions registradas (`register-all.ts`)

| type | Side effect | Send gate | Action Policy (se IA) | Ready Model? |
|---|---|---|---|---|
| `add_tag` | leve | n/a | `add_tag` | SIM |
| `assign_owner` | leve | n/a | — | SIM |
| `create_or_move_lead` | importante | n/a | `move_lead_stage` se IA | SIM |
| `call_webhook` | importante | n/a (egress) | `call_external_api` | avançado |
| `send_whatsapp_message` | crítico | SIM + comando + `send_intent: conversational_auto` | `send_message` | com cuidado |
| `send_ai_message` | crítico | SIM + `ai_mode` | `send_message` | só se AI_MODE permitir |

Não há `create_task`, `branch`, `wait` genérico, `recipe` table.

**Configurável por tenant?** SIM (`automation_rules` por `organization_id`).  
**job_queue / event_log?** Consome `event_log`; envio usa o caminho de mensagens (não inventa fila paralela).  
**Idempotência de regra:** **NÃO** há unique `(organization_id, name)`. Clicar duas vezes no instalador **pode** duplicar regras. Gap P0 do instalador, não da engine.

Branch/visual builder: **não** é necessário para Simple Mode. Advanced Mode já edita regra na UI de webhooks.

---

## 11. Templates / presets / blueprints já existentes

Pesquisa no repo (o que serve para Ready Models):

| Nome | Tipo | Reusar? |
|---|---|---|
| `PACOTES` / `PacoteDeFunil` | TS, funil | **SIM — núcleo da definition** |
| `aplicarPerfilDoNegocio` | instalador | **SIM — generalizar** |
| `perfil-locadora` / `perfil-advocacia` | extras TS | **SIM — virar dados do modelo, não if** |
| `RAMOS_DO_NEGOCIO` | 3 portas | **SIM — expandir lista** |
| `fn_aplicar_quadro_do_onboarding` | RPC | **SIM** |
| `fn_seed_default_pipeline_for_org` | trigger e-commerce | substituir efeito via instalador |
| `message_templates` | textos tenant | SIM para copy inicial |
| templates Meta | canal oficial | não é Ready Model |
| `capacidadesPadraoDoOnboarding` | agent | opcional, Advanced |
| MCP `TOOLS_LOCADORA` | connector MOOPE | **não** misturar no core |
| Playbooks / reentry | `playbook_versions`, `reentry_template_versions` | Advanced — não Simple Mode |
| Skills | `lib/ai/skills/install.ts` | Advanced |
| “blueprint / ready_models / recipe” | **não** há tabela | não criar sem prova |

Não assumir tabela nova. A definition pode continuar em TypeScript versionado no repo (`locacao@1.0`) na 3B. Tabela só se o produto precisar editar modelos sem deploy — **P3**.

---

## 12. Tenant settings

`organizations.settings` (jsonb) + colunas da org. Classificação do que o Simple Mode toca:

| Classe | Chaves / peças | Simple Mode? |
|---|---|---|
| CRM | `perfil_do_negocio` `{ id, aplicado_em }`, `lost_reasons_extra` | SIM |
| Atendimento | `routing.mode` (`manual` \| `round_robin`), `visibility_mode` | SIM |
| WhatsApp | não mora em settings — `channel_sessions` | passo do wizard |
| AI | `ai_mode`, `ai_action_policy`, `ai_dispatch_mode` | SIM (modo); policy = Advanced |
| RAG | binding no agente / KB da org | Advanced |
| Agent | tabela `ai_agents`, não settings | não instalar por padrão |
| Branding | `settings.branding` | fora do wizard mínimo |
| Onboarding | `onboarded_at` (coluna) | SIM |
| MOOPE | `settings.moope` | só conector |
| Outros | locale, timezone, retenção — `tenantSchema` | fora do Simple Mode |

Simple Mode **cabe** nestes settings + cópia de pipeline. Falta na chave de perfil: `version`, `subtype`, `installed_artifacts`, `ownership`. Hoje só `{ id, aplicado_em }`.

Catch do `aiModeSchema`: ausente em org **antiga** = `autonomous`. Org **nova** grava `off`. Não misturar os dois.

---

## 13. WhatsApp / channel setup

Providers **CONFIRMADOS:**

- WAHA / QR (caminho do wizard `connect-whatsapp`)
- Meta (oficial, templates)
- Zernio (partner)
- Twilio (presente no código/schema)

| Pergunta | Resposta |
|---|---|
| Caminho mais simples | QR WAHA no passo já existente |
| Quantos passos | 1 no wizard (conectar); detalhe em `/app/connections` |
| Conhecimento técnico | QR = baixo; Meta/Twilio = tokens — Advanced |
| Vários números | SIM — `channel_sessions` por org |
| Número se vincula a | sessão + conversas; agente pode exigir `channel_session_id` para publicar |
| Routing por canal | routing é **org-level** (`settings.routing`), não por número |
| Agent ↔ canal | publish da versão liga canal |
| Conversacional vs operacional | **`send_intent`**, não segundo tipo de número |
| No wizard futuro | só “Conecte o WhatsApp” (QR). Resto em Conexões |

Não alterar providers.

---

## 14. Routing / atendentes

| Pedido do wizard | O que existe |
|---|---|
| Quem atende? Todos / selecionar | Members `user_organizations` (viewer < agent < manager < admin). **Não** há “pool nomeado” além do time |
| Como distribuir? Manual | `settings.routing.mode = manual` (**default**) |
| Round-robin | `round_robin` — existe |
| Sequencial | **NÃO** |
| Load-balancing | **NÃO** (comentário no schema: pós-MVP) |
| Availability | `attendant_availability` (timezone + windows; vazio = 24/7) |
| Assignee / owner | conversa assigned + lead `owner_user_id` |
| Transfer / takeover | claim, handoff, `assumirPeloEnvioHumano` → `bot_silenced_until = infinity` |
| Visibilidade | `all` \| `own_and_unassigned` \| `own` |

UI: `/app/settings/atendimento` + `/app/team`.

Wizard “Quem atende?” / “Como distribuir?” mapeia **1:1** para routing + convites. Sem schema novo. Sequencial = P3.

---

## 15. AI_MODE como UX

Quatro modos **não alterar**. Tradução pedida × UI atual (`_ai-mode.tsx`):

| Modo | Linguagem simples pedida | Cópia atual da tela | Cabe? |
|---|---|---|---|
| OFF | Sem IA | “IA desligada…” | SIM — só trocar rótulo |
| COPILOT | Assistente IA | “IA ajuda o atendente…” | SIM |
| CONTROLLED | IA com ações autorizadas | “IA pode executar apenas ações autorizadas” | SIM |
| AUTONOMOUS | Atendimento automático | “Agente pode atuar sozinho…” | SIM |

Persistência: `organizations.settings.ai_mode` — **por tenant**. Hierarquia efetiva GLOBAL → TENANT → CHANNEL → AGENT → CONVERSATION (`lib/ai/execucao/`). Kill continua matando.

Melhor ponto no wizard: **passo próprio de modo**, **antes** de criar/publicar agente. Publicar agente só se o modo não for OFF. Hoje o passo `setup-ai` inverte essa ordem.

---

## 16. Copilot configurável

Um `copilot_turn`. Envelope em `lib/ai/copiloto/schema.ts`:

- `summary`, `intent`, `suggestedReply`, `suggestedNextAction`, `extractedFields`, `confidence`
- Intents **fixos e genéricos:** PRICE, PRODUCT_INFO, DEMO, SUPPORT, COMPLAINT, PAYMENT, HUMAN_REQUEST, FOLLOW_UP, OTHER

Prompt **CONFIRMADO** hardcoded em `SYSTEM_COPILOTO` (`gerar.ts`). **Não** injeta:

- knowledge / RAG
- fields do pipeline
- contact/lead
- instruções do tenant
- vocabulário do modelo

`extractedFields` é `Record<string,string>` aberto — o modelo inventa as keys.

Adaptação Locação/Advocacia/Comercial/Serviços: **o mesmo copilot**, com overlay de settings do modelo (instruções + lista de field keys + rótulos de intent). **Não** quatro copilots. Knowledge entra no overlay (3B/3C), não no envelope.

---

## 17. RAG / knowledge

**PRECISAMOS CRIAR NOVO RAG? NÃO**

Camada atual:

- fontes: `ai_knowledge_sources` (org)
- chunks + embeddings (`pgvector`)
- versões + `activate_kb_version`
- retrieval: RPC `retrieve_top_k_chunks` (SECURITY DEFINER, filtra org)
- busca compartilhada: `lib/ai/knowledge/busca.ts`
- agente: `lib/agent-engine/agent/search-knowledge.ts` (KB **publicada do agente**)
- UI: `/app/ai/knowledge/sources`

| Pergunta | Resposta |
|---|---|
| Ready Model instala conhecimento inicial? | SIM — INSERT de sources no tenant (cópia). Nunca source global mutável pelo update do sistema |
| Knowledge global/system? | **NÃO**. Chunk/source/version são `organization_id` **+ `agent_id`**. Sem acervo global instalável |
| Combinar system + tenant? | Só se system for **template copiado** (versão no modelo). Não misturar embedding de outra org |
| Versionar padrão? | `modelo@version` na definition; KB do tenant tem versão própria |
| Update do sistema sobrescreve cliente? | **NÃO pode.** Upgrade = opt-in / diff. Ownership tenant |
| Copilot consulta knowledge? | **NÃO hoje** |
| Agents usam a mesma camada? | SIM — mesma RPC |

---

## 18. MCP / tools / skills

Catálogo em `lib/mcp/tools/catalogo/`. Action Policy em `AI_ACTIONS`. Skills: `/app/ai/skills` (agente).

Classificação (capability de produto, não rename de tool):

| Capability | Classe | Tool / ação próxima |
|---|---|---|
| read_contact / conversation / lead | READ ONLY | `crm_get_*`, `crm_list_*` |
| search_knowledge | READ ONLY | retrieve + MCP |
| summarize / classify / extract / suggest_reply | READ ONLY | Copilot (não é tool de mutação) |
| add_tag | LIGHT | `add_tag`, `crm_manage_tags` |
| create_task | LIGHT (policy) | **sem executor de automação** |
| assign / schedule follow-up | LIGHT–IMPORTANT | `assign_owner`, `crm_schedule_followup` |
| move_lead_stage | IMPORTANT | `crm_move_lead_stage`, `create_or_move_lead` |
| send_message | CRITICAL | `crm_send_whatsapp_message`, actions de send |
| call_external_api | CRITICAL | `call_webhook` |
| operational_moope_action | CRITICAL | `moope_*` em `TOOLS_LOCADORA` |

Ready Model **sugere** allowlist (ex.: locação comercial: extract + add_tag + move com confirm; advocacia: **sem** aconselhamento, sem send autónomo). Não altera a policy engine.

`TOOLS_LOCADORA` (`moope_lookup_locatario`, retrato, oferta…) é **connector**, não modelo de CRM. Não hardcodar no core de atendimento.

---

## 19. Agents

Existe o ciclo completo: definition, versions, publish, channel bind, knowledge bind, pause, handoff, isolamento por org. Wizard **cria** agente default (`createDefaultAgent.ts`) e tenta publicar (falha fechada se sem canal/chave).

Prompts do onboarding ainda têm templates `ecommerce_*` — resíduo de loja, embora o texto agora receba o ramo.

**Recomendação Ready Model (inicial):**

**C. não instalar agent por padrão**, com escape **B** se o usuário escolher Assistente / Controlada / Automática.

Motivo: org nova já nasce `ai_mode: off`; publicar agente no wizard reabre o problema “IA assumiu o atendimento”. Simple Mode escolhe o **modo**. Advanced Mode cria/publica o agente em `/app/ai/agents`.

Se 3B criar agente, deve nascer **unpublished** e só publicar quando o modo for AUTONOMOUS (ou CONTROLLED com policy explícita).

---

## 20. Action Policy

Já na fundação. Não alterar.

- Allowlist vazia **nunca** vira ALLOW.
- CONTROLLED: leitura/sugestão ok; `move_lead_stage` pede confirmação; send/API/MOOPE deny por default.
- Tabela `ai_action_requests` + confirmação no Inbox.
- Executor atual (`lib/ai/acoes/executar.ts`): **só** `move_lead_stage`.
- A tela de atendimento **persiste só `ai_mode`**. `ai_action_policy` existe na API e **não tem UI**.

Ready Model só **semeia** `settings.ai_action_policy.allow/confirm`. Runtime continua genérico.

---

## 21. Mensagens / templates

| Tipo | Onde vive | Editável pelo cliente? |
|---|---|---|
| Mensagem humana | `messages` + composer, `sent_via=user` | sim |
| Automática (automação) | action `send_whatsapp_message` (texto na regra) | sim, na regra |
| Resposta rápida / modelo | `message_templates` (`lib/operacao/modelos-de-mensagem.ts`), UI `/app/templates` | sim |
| Follow-up | nodes/template do flow; `mode: template` no engine | sim |
| Template oficial Meta | sync do WABA | sim, no canal |
| Campanha | motor de campanha separado (throttle 5s) | Advanced — **fora** do Simple Mode 3B |
| Operacional MOOPE | `send_intent=operational_moope` | conector |
| Suggested reply Copilot | `ai_copilot_suggestions` | atendente edita no composer |

Ready Model pode semear `message_templates` + textos de follow-up. **Nada** hardcoded no runtime.

---

## 22. Loss reasons

Três camadas **CONFIRMADAS**:

1. Canônicos (`CANONICAL_LOST_REASONS`): `requested_by_customer`, `price`, `no_response`, …
2. Por pipeline: `settings.lost_reasons` (locadora/advocacia já instalam lista em português)
3. Extra da org: `lost_reasons_extra` (máx. 50) — a UI grava; **`fn_validate_lost_reason_required` ignora**. Motivo só da org **quebra no INSERT de perda** até estar também em `pipeline.settings.lost_reasons` ou nos 8 canônicos.

Edição: settings do pipeline + tenant. Filtro/analytics: **PARCIAL** (métricas têm won/lost, não breakdown por motivo).

Ready Model: só preencher `pipeline.settings.lost_reasons`. Sem tabela nova.

Locadora atual é **de frota/app** (CNH, score, 99), não genérica de locação. 3B deve generalizar (preço, sem disponibilidade, concorrente, sem retorno, desistiu, outro) e deixar subtype acrescentar opções — **dados**, não `if`.

---

## 23. Dashboard / métricas

Tela: `/app/metrics` (“Desempenho”), 30 dias, funil + atendente + first response + won/lost + painel de atrito.

| Métrica pedida | Estado |
|---|---|
| Novos contatos | NÃO EXISTE (sem rota/widget agregado) |
| Leads / por stage | EXISTE (funnel counts) |
| Conversão / won / lost | EXISTE |
| First response | EXISTE |
| Atendente | EXISTE (manager+ compara) |
| Origem | PARCIAL / NÃO no painel principal |
| Canal | PARCIAL |
| Follow-up | PARCIAL (`/app/ai/followups`, outcome-stats) |
| Intent | NÃO (Copilot grava intent; dashboard não agrega) |
| IA / custo IA | PARCIAL (`/app/ai/usage`) |
| WhatsApp volume | PARCIAL (não no Desempenho) |

Não criar dashboard novo na 3B.

---

## 24. MOOPE connector

Standalone é obrigatório. CRM funciona sem Gestão.

Peças: `lib/moope/` (enviar, provisionar, cliente) + `app/api/v1/integrations/moope/` + UI `/app/integrations/moope`.

Diferencial futuro (não implementar):

```
lead (crm_leads)
  → locatário / cliente (lookup tools já existem)
  → contrato / item
  → cobrança (já há 2º funil “Cobrança” no perfil locadora)
  → checklist / operação (send_intent=operational_moope)
```

O 2º funil Cobrança é **configuração de locação**, útil quando há Gestão; no CRM sozinho pode nascer desligado (toggle do modelo). Provisionamento **não** deve pular o wizard para sempre — hoje `onboarded_at` no INSERT impede Simple Mode no tenant MOOPE. Gap de produto (P1): provisionar modelo + oferecer WhatsApp/atendentes/AI_MODE sem forçar locadora hardcoded.

---

## 25. Simple Mode (desenho mínimo sobre o que existe)

Não inventar outro onboarding. **Reordenar e traduzir** `PASSOS`.

Proposta (6 passos visíveis; 7 se Locação pedir subtype):

| Passo | Pergunta | Grava em | Já existe? |
|---|---|---|---|
| 1 | Qual é o seu negócio? (+ subtype se Locação) | `perfil_do_negocio` + instalador de modelo | Ramos 3 portas — **expandir** |
| 2 | Conecte seu WhatsApp | `channel_sessions` | `connect-whatsapp` |
| 3 | Quem atende? / Como distribuir? | members + `settings.routing` | team + atendimento — **não está no wizard** |
| 4 | Como quer organizar? (preview do quadro) | pipeline/stages/fields | `funil` |
| 5 | Lembretes e follow-up? (toggles) | ligar flow/regra pronta | UI avançada existe; **toggle simples não** |
| 6 | Como usar IA? (4 modos em linguagem simples) | `ai_mode` | tela existe; **passo do wizard é criar agente** |
| — | Revisar e ativar | `onboarded_at` | `done` + `finishOnboarding` |

Remover do Simple Mode: criar/publicar agente, testar agente, Nuvemshop. Convite de time pode ficar no passo 3 ou no `done` (já existe `invite-team`).

Personalizado: mesmo wizard, pacote `generico` + nomes editáveis no passo 4.

---

## 26. Advanced Mode

Telas que **já servem** (não duplicar):

| Domínio | Porta |
|---|---|
| Pipeline / stages / fields / loss | `/app/settings/tenant/pipelines` |
| Perfil / trocar modelo | `/app/settings/perfil` |
| Tags | inbox + settings de conversa |
| Automações | `/app/webhooks` (regras) |
| Follow-ups | `/app/ai/followups` |
| Routing / AI_MODE / policy | `/app/settings/atendimento` |
| Knowledge | `/app/ai/knowledge/sources` |
| Agents | `/app/ai/agents` |
| Channels | `/app/connections` |
| Templates | `/app/templates` |
| Agenda | `/app/agenda` + tipos |
| Team | `/app/team` |

Gaps reais de Advanced (não bloqueiam Simple Mode):

- Sem unique de automação por “recipe id” (upgrade/idempotência)
- Copilot sem overlay de fields/knowledge
- Sem sequential routing
- `create_task` sem executor
- `lead_state` legado ao lado de `crm_leads`
- Perfil locadora ainda é “frota/app”, não locação genérica

---

## 27. Ready Model — Locação (proposta, não implementar)

**Definition** `locacao@1.0` + `subtype` em settings: `veiculos` | `maquinas` | `ferramentas` | `imoveis` | `outros`.

O subtype **só muda** labels/options de fields e tags. Mesmo pipeline. Sem `if subtype` no runtime.

**Pipeline (default):** Novo contato → Qualificação → Cotação / Proposta → Negociação → Fechamento (`won`/`lost` do core).

O quadro atual `Locatários` + `Cobrança` continua válido como **opção** do modelo (2º funil), não como único formato, e não amarrado a veículo.

**Fields genéricos:** tipo de item; quantidade; período; cidade/local; necessidade; orçamento; origem.  
Subtype veículos pode **renomear** “tipo de item” → “veículo” na definition — continua `key` estável (`item_tipo`).

**Tags:** novo, qualificacao, proposta, atraso (se cobrança ligada).  
**Loss:** preço; sem disponibilidade; concorrente; sem retorno; desistiu; outro.  
**Automações:** lead.created → tag novo; stage proposta → (opcional) follow-up se silêncio.  
**Follow-up:** 1 fluxo “não respondeu em 24h” opt-in no wizard.  
**Intents:** envelope atual; instrução “locação de bens”.  
**Copilot:** field keys do pipeline.  
**Knowledge:** FAQ copiado (prazo, caução, documentos) — tenant edita.  
**Policies:** default OFF ou COPILOT; CONTROLLED só com confirm em `move_lead_stage`.  
**Tasks:** tipos de agenda “Visita / retirada” se subtype precisar — P2.  
**MOOPE tools:** só se conector presente; não no modelo base.

---

## 28. Ready Model — Advocacia (proposta, não implementar)

**Não** automatizar aconselhamento jurídico. **Não** garantir resultado. AI_MODE default: OFF ou COPILOT.

**Pipeline:** Novo contato → Triagem → Documentação → Análise → Reunião → Contratação.

O 2º funil `Processos` atual é **pós-contratação** — Advanced / toggle, não obrigatório no Simple Mode.

**Fields:** área jurídica; tipo de demanda; cidade; urgência; documentação (select/multiselect).  
**Tags:** urgente, triagem, documentos.  
**Loss:** não aderente; sem retorno; não contratou; documentação; outro.  
**Automações:** tag + mover para documentação **só** com humano ou CONTROLLED+confirm.  
**Follow-up:** “faltam documentos” / “não respondeu” — template sem tese jurídica.  
**Intents:** SUPPORT / HUMAN_REQUEST / FOLLOW_UP; instrução “não aconselhe”.  
**Knowledge:** horários, áreas de atuação, lista de documentos — **não** jurisprudência como verdade.  
**Policies:** `send_message` deny; `call_external_api` deny.  
**Tasks/agenda:** reusar `TIPOS_DE_AGENDA` já no perfil (consulta, audiência, prazo).

---

## 29. Ready Model — Comercial / Vendas (proposta, não implementar)

Reusar pacotes `loja` / `saas` / `generico` como **uma** definition `comercial@1.0`.

**Pipeline:** Novo lead → Qualificação → Proposta → Negociação → Fechamento.

**Mínimo:** fields produto, orçamento, origem, tamanho da empresa; loss preço / concorrente / sem retorno; follow-up 24–48h opt-in; AI_MODE à escolha; sem 2º funil.

---

## 30. Ready Model — Serviços (proposta, não implementar)

Já existe pacote `servicos` (“Orçamentos”).

**Pipeline:** Novo contato → Entendimento → Orçamento → Agendamento / Execução → Fechamento.

**Mínimo:** fields tipo de serviço, cidade, urgência; agenda se o tenant ligar; follow-up de orçamento não respondido; loss preço / desistiu / sem retorno.

---

## 31. Personalizado

Menor experiência: pacote `generico` + passo 4 editável (nome do quadro + etapas) + passos 3, 5, 6.

Não pedir MCP/RAG/policy no Simple Mode. Isso já está no Advanced.

`outros` hoje pede texto livre e escolhe pacote por similaridade de prosa (`escolherPacotePorTexto`). Manter como fallback, não como quinto modelo “mágico”.

---

## 32. Estratégia de versionamento

Distinguir:

```
MODEL DEFINITION          TENANT INSTALLED CONFIG
locacao@1.0          →    pipelines reais, settings reais, regras reais
(repo / TS)               organizations.settings.perfil_do_negocio
                          { id, version, subtype, aplicado_em,
                            artifact_ids[], ownership: "tenant" }
```

Depois da instalação, **o tenant é dono**. `locacao@1.1` **nunca** sobrescreve em silêncio.

Proposta (não implementar):

| Conceito | Mecanismo mínimo |
|---|---|
| `installed_version` | campo no bloco `perfil_do_negocio` |
| ownership | sempre tenant após copy |
| upgrade | tela em `/app/settings/perfil`: diff (etapas/fields/regras novas) |
| merge | só artifacts sem customização detectada (mesmo slug + mesmo set de stages) |
| opt-in | botão “Aplicar atualização” |
| reinstall protection | se `funil_com_negocios` ou hash de fields ≠ definition → criar quadro novo ou recusar |

Não precisa de tabela `ready_model_installs` no MVP se o bloco jsonb + slugs estáveis forem suficientes. Tabela vira P2 se o diff ficar frouxo.

---

## 33. Idempotência

Riscos reais **CONFIRMADOS**:

- `automation_rules` **sem** unique `(organization_id, name)` → regra duplicada
- 2º clique em aplicar perfil: `quadroJaServeOPacote` evita recriar **etapas** se won/lost já batem; extras de locadora/advocacia já tentam “não recriar cobrança/processos”
- Tags/fields: merge atual **pode** reescrever settings do funil
- Agente: `createDefaultAgent` pode criar segundo se a action não achar o primeiro

Mínimo proposto (3B):

1. Chave estável por artifact: `slug` de pipeline + `external_id`/`name` prefixado `rm:<model>:<key>` em regras (coluna nova **só se** name não bastar — preferir name estável + select-before-insert)
2. Instalador único `aplicarReadyModel(admin, orgId, definition)` — sem if de nicho
3. Capturar `23505` onde houver unique
4. Gravar `perfil_do_negocio.id + version`; segundo clique no mesmo = no-op

---

## 34. Troca de modelo

Nunca apagar dados.

Comportamento já próximo: `fn_aplicar_quadro_do_onboarding` recusa `funil_com_negocios` e o instalador **cria quadro novo** e o promove a default. Leads antigos ficam no funil antigo.

Proposta:

| De → Para | Ação |
|---|---|
| Locação → Personalizado | manter quadros; marcar perfil personalizado; não deletar |
| Advocacia → Comercial | criar/ativar quadro comercial como default; arquivar **só** se vazio e o usuário pedir |
| Qualquer troca | archive = `is_archived` no pipeline, nunca DELETE em leads |
| Rollback | promover de novo o pipeline anterior (`is_default`) |

Migration assistida de cards entre funis = **P2**. 3B não move lead automaticamente.

---

## 35. Matriz de gaps

| Domínio | Já existe? | Reutilizar | Gap | Schema novo? | UI nova? | Prioridade |
|---|---|---|---|---|---|---|
| onboarding | SIM | wizard + passos | ordem agent-centric; 3 ramos só | NÃO | evoluir passos | P0 |
| ready models | PARCIAL | PACOTES + perfis | definition única; sem if; version | NÃO no MVP | perfil + wizard | P0 |
| pipelines | SIM | crm_pipelines/stages + RPC | seed Pedidos e-commerce | NÃO | existente | P0 |
| crm_leads | SIM | oportunidade | nenhum de deals | NÃO | existente | — |
| fields | SIM | pipeline.settings.fields | editor do lead não wired; PATCH omite; Copilot não lê keys | NÃO | **wire UI existente** | P1 |
| tags | SIM | arrays + canonical | cores | NÃO | existente | P2 |
| tasks | PARCIAL | agenda + follow-up + activities | `create_task` sem executor | NÃO | não | P2 |
| activities | SIM | crm_lead_activities | — | NÃO | existente | — |
| follow-ups | SIM | enrollments + cron | toggle simples no wizard | NÃO | passo wizard | P1 |
| automations | SIM | automation_rules | unique/recipe id; sem branch | NÃO | existente | P0 (idempotência) |
| templates | SIM | message_templates + PACOTES | seed de copy | NÃO | existente | P1 |
| WhatsApp | SIM | connect-whatsapp | — | NÃO | existente | — |
| routing | PARCIAL | manual / RR | sequential; pool nomeado | NÃO | passo wizard | P1 (passo) / P3 (seq) |
| AI_MODE | SIM | settings + tela | no wizard; rótulos simples | NÃO | passo + copy | P0 |
| Copilot | SIM | um envelope | overlay instruções/fields/KB | NÃO | não | P1 |
| RAG | SIM | KB org | seed + não overwrite; Copilot não lê | NÃO | existente | P2 |
| MCP/tools | SIM | catálogo + policy | locadora no catálogo ≠ modelo | NÃO | não | P2 |
| agents | SIM | ai_agents | wizard publica cedo | NÃO | não criar no Simple | P0 |
| Action Policy | SIM | authorizeAiAction | seed por modelo | NÃO | atendimento | P1 |
| loss reasons | SIM | pipeline + extra | listas genéricas vs frota | NÃO | existente | P1 |
| dashboards | PARCIAL | /app/metrics | intent/volume | NÃO | não | P3 |
| metrics | PARCIAL | usage + followup stats | — | NÃO | não | P3 |
| MOOPE connector | SIM | provisionar + tools | hardcoded locadora; pula wizard | NÃO | não | P1 |

---

## 36. P0 / P1 / P2 / P3

### P0 — bloqueia o produto genérico

- Definition de Ready Model como **dados** + instalador **único** (apagar os `if locadora/advocacia` do apply)
- Instalação idempotente (regras e 2º funil)
- Wizard: negócio + AI_MODE em linguagem simples; **não** publicar agente por default
- Não colocar `if` de segmento no runtime

### P1 — MVP comercial

- Ramos de primeira classe: Locação (com subtype), Advocacia, Comercial, Serviços, Personalizado
- Passos “quem atende” + “follow-up on/off”
- Locação genericizada (não só frota/99/CNH)
- Copilot overlay: instruções + field keys do pipeline
- MOOPE provision usa o mesmo instalador; não assume locadora no código
- Semear loss reasons / fields / tags por modelo
- `installed_version` + recusa de overwrite silencioso

### P2 — depois do piloto

- Seed de knowledge + Copilot lendo RAG
- Diff/upgrade opt-in de `modelo@1.1`
- Automações/receitas extras no pack
- 2º funil (Cobrança / Processos) como toggle
- `create_task` de verdade ou desistir do nome na policy
- Tabela `ready_model_installs` se jsonb não aguentar o diff

### P3 — nice-to-have

- Sequential routing
- Dashboard de intent / volume WhatsApp
- Editor visual de branch
- Modelos novos (clínica, imobiliária — **já são PACOTES**; só faltam porta no wizard)
- Deep link Gestão (contrato/item/cobrança)

---

## 37. Riscos

1. **Instalador com if de nicho cresce** — cada modelo novo vira branch. Mitigação: um apply data-driven na 3B.
2. **Wizard cria agente autónomo** enquanto o default seguro é OFF — regressão da fundação.
3. **MOOPE provision** marca `onboarded_at` e instala locadora — tenant Gestão nunca vê Simple Mode.
4. **Seed Pedidos** — quem abandona o wizard fica com funil de e-commerce.
5. **Duplicar automação** — sem unique, upgrade/reinstall polui o tenant.
6. **Tools `moope_*` no catálogo** — tentação de `if locadora` no agente. Devem permanecer allowlist de connector.
7. **lead_state vs crm_leads** — Ready Model no funil errado. Só `crm_leads`.
8. **Copilot intents de produto** — PRICE/DEMO soam loja; overlay de rótulo resolve sem quatro schemas.
9. **Sobrescrever fields do cliente** num “reaplicar perfil”.
10. **Advocacia + AUTONOMOUS** — risco jurídico. Default do modelo = OFF/COPILOT.

---

## 38. Dívidas

- `lead_state` paralelo a `crm_leads`
- Templates de prompt `ecommerce_*` no onboarding do agente
- Pacotes `clinica` / `imobiliaria` / `curso` existem mas as portas do welcome não os oferecem
- Perfil locadora = frota para app, não locação genérica
- `create_task` na policy sem action; executor CONTROLLED só move lead
- Custom fields: schema existe; editor do lead **não wired**; PATCH não escreve
- `lost_reasons_extra` org: UI grava, trigger **ignora**
- Knowledge é por **agente**, não acervo solto da org
- Welcome não instala perfil; wizard e `/settings/perfil` são dois ganchos
- Follow-up ganho/perdido não cancela sozinho
- `ai_action_policy` sem UI
- Copilot sem KB, sem lead, sem fields
- `automation_rules` sem chave de recipe
- `perfil_do_negocio` sem version/subtype/artifacts
- Provision MOOPE acoplado a locadora
- Catch `aiModeSchema` → autonomous em org antiga sem chave
- UI de automações vive em “Webhooks” — Advanced Mode ok; Simple Mode precisa de toggle, não dessa tela

---

## 39. Arquivos principais inspecionados

```
lib/onboarding/passos.ts
lib/onboarding/ramo-do-negocio.ts
lib/onboarding/pacotes-de-funil.ts
lib/onboarding/aplicar-perfil.ts
lib/onboarding/perfil-locadora.ts
lib/onboarding/perfil-advocacia.ts
lib/onboarding/o-que-mais-existe.ts
app/onboarding/**
app/actions/onboarding/createDefaultAgent.ts
app/actions/onboarding/finishOnboarding.ts
app/app/settings/perfil/**
lib/auth/provision.ts
lib/schemas/settings.ts
lib/schemas/leads.ts
lib/schemas/routing.ts
lib/leads/active-lead.ts
lib/automation/engine.ts
lib/automation/actions/register-all.ts
lib/followup/reactivity.ts
lib/followup/retorno.ts
lib/followup/gatilho-etapa.ts
lib/ai/execucao/modos.ts
lib/ai/acoes/autorizar.ts
lib/ai/copiloto/schema.ts
lib/ai/copiloto/gerar.ts
lib/ai/knowledge/busca.ts
lib/mcp/tools/catalogo/**
lib/moope/provisionar.ts
lib/navigation/registry.ts
app/app/settings/atendimento/_ai-mode.tsx
app/app/metrics/_components/MetricsClient.tsx
supabase/baseline.sql  (seed pipeline, automation_rules, followup_*, calendar_*, lead_state)
```

---

## 40. Proposta exata da Etapa 3B

**Nome:** MOOPE CRM — Ready Models MVP  
**Objetivo:** o usuário escolhe um modelo, o sistema **copia** configuração para o tenant, o runtime **não** ganha `if` de segmento.  
**Fora:** novo CRM, deals, novo RAG, nova automation engine, novo MCP, novo Copilot, campanhas, Gestão deep-link, push.

### Escopo mínimo (reusar o core)

1. **Catalogo de definitions em TypeScript** (não tabela):
   - `locacao@1.0` (subtypes como dados)
   - `advocacia@1.0`
   - `comercial@1.0` (fundir loja/saas/generico comercial)
   - `servicos@1.0`
   - `personalizado@1.0` (= `generico` + edição de nomes)
2. **Instalador único** `aplicarReadyModel` — substitui os `if` de `aplicarPerfilDoNegocio` e o call direto em `provisionar.ts`. Copia: pipeline default, stages, vocabulary, fields, lost_reasons, tags canônicas, bloco `perfil_do_negocio` com `version`. Opcional: 0–1 automation_rule + 0–1 follow-up pointer, com select-before-insert.
3. **Wizard evolui**, não nasce outro:
   - Portas do passo 1 = os 5 modelos
   - Locação pergunta subtype
   - Passo de AI_MODE (copy simples) no lugar de “criar agente”
   - Passo curto de routing (manual / round-robin)
   - Toggle follow-up
   - Funil mostra preview do pack
   - `testar` / publish de agente **fora** do Simple Mode
4. **Idempotência + troca:** mesmo id+version = no-op; funil com negócios → quadro novo, sem delete; sem overwrite de fields customizados.
5. **Copilot:** aceitar `system` extra + lista de field keys do pipeline default (settings). Mesmo envelope. Sem quatro intents de nicho no Zod.
6. **Provas:** testes de instalador (locação duas vezes = 1 cobrança; advocacia não chama código de locadora); teste de que `inbound-turn` / `before-send` / `gerar.ts` **não** ramificam por `perfil_do_negocio.id`; typecheck/lint.

### Não fazer na 3B

- Migration de tabela `ready_models` (só se o instalador não fechar sem coluna — hoje fecha com jsonb)
- Knowledge seed (P2)
- Upgrade diff visual rico
- Sequential routing
- Dashboard novo
- Agent publicado no activate
- Hardcode de veículos no core

### Critério de aceite da 3B

Uma org nova percorre Simple Mode, sai com `ai_mode` escolhido, um funil do modelo (não Pedidos), e o runtime idêntico à fundação. Trocar para Personalizado não apaga leads.

---

## Veredito

```
READY MODELS PODE SER CONSTRUÍDO SOBRE O CORE ATUAL: SIM
PRECISA CRIAR NOVA ENGINE DE AUTOMAÇÃO: NÃO
PRECISA CRIAR NOVO RAG: NÃO
PRECISA CRIAR NOVO CRM/DEALS: NÃO
SIMPLE MODE PODE SER CONSTRUÍDO SEM DUPLICAR O CORE: SIM
```

---

**STOP.** Etapa 3A encerrada. Sem implementação da 3B. Sem commit de feature. Sem push. Aguardando revisão de engenharia.

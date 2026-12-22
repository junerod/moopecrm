# MOOPE Meu Assessor — Fase 0, diagnóstico técnico

Data da leitura: 2026-09-19. Escopo: código deste repositório (`DeskcommCRM` / MOOPE CRM). Nenhuma migration, nenhum schema, nenhuma dependência e nenhum fluxo do CRM foram alterados.

**Como ler.** Tudo abaixo foi lido no código e nas configs versionadas. Não houve chamada à API da Zernio, nem inspeção de banco de produção, nem abertura de `.env`. Onde o símbolo não existe, o texto diz **NÃO EXISTE**. Onde existe mas não serve ao Assessor do jeito que está, diz **PARCIAL**.

---

## 1. Estado atual do ecossistema

Este repositório é **um produto**: o CRM de atendimento e vendas. A monetização documentada é self-host em VPS, não assinatura (`CLAUDE.md`). Dentro de uma instalação o banco é multi-tenant (`organizations` + RLS). Entre produtos MOOPE, o único contrato implementado é a ponte CRM ↔ locadora/jurídico.

O que existe de verdade:

| Peça | Estado | Onde |
| --- | --- | --- |
| CRM (inbox, funil, contatos, campanhas, agenda, knowledge) | EXISTE | `app/app/`, `app/api/v1/` |
| WhatsApp via WAHA e via Zernio | EXISTE | `lib/channels/` |
| Agente de IA com tools | EXISTE | `lib/agent-engine/`, `lib/mcp/tools/` |
| RAG com pgvector | EXISTE | `ai_chunks`, `retrieve_top_k_chunks` |
| Ponte com a locadora | EXISTE | `lib/moope/`, `docs/integrations/moope/protocolo.md` |
| Identidade global / SSO entre produtos | NÃO EXISTE | ver seção 2 |
| Assinatura / plano / Stripe | NÃO EXISTE | busca por billing/assinatura de plano não achou produto |
| Meu Assessor | NÃO EXISTE | zero ocorrência no código de auth ou de canal |

A ponte com a locadora **não** é um segundo produto deste repo. A locadora continua dona do cadastro (contrato, boleto). O CRM é o atendimento. Os dois se falam por HTTP: chave `mop_`, eventos, e um launch de 90 segundos para abrir o CRM já logado. O protocolo declara isso em voz alta: “SSO SAML/OIDC nesta leva — o launch de 90s resolve o clique no menu.” (`docs/integrations/moope/protocolo.md`, seção “O que não fazer”).

Consequência para o Assessor: ele não “nasce dentro” deste repo sem virar mais um módulo do CRM. A visão pedida (app, backend, banco e plano próprios) está alinhada com o que o código permite. O que o código **não** oferece pronto é o login compartilhado.

---

## 2. Estado real do SSO

**SSO entre produtos não existe.** O que existe são dois planos de autenticação locais desta instalação, mais uma ponte de parceiro.

### 2.1 Onde está

| Peça | Arquivo | Função |
| --- | --- | --- |
| Sessão humana | `lib/supabase/server.ts`, `lib/auth/server.ts` | cookie `sb-deskcomm-auth`; `loadAuthUser`, `requireAuth` |
| Login por senha | `app/actions/auth/signInWithPassword.ts` | `signInWithPassword` |
| Borda | `proxy.ts` | `getUser()`; sem usuário → 401 em `/api/*` ou redirect `/login` |
| Papel | `lib/auth/require-role.ts` | `requireRole` |
| Platform admin | `lib/auth/requirePlatformAdmin.ts` | `requirePlatformAdmin` |
| Chave de parceiro | `lib/moope/chave.ts`, `lib/moope/auth.ts` | `gerarChaveDeEntrada`, `resolverConexaoPeloBearer` |
| Launch de 90s | `lib/moope/launch.ts` | `assinarLaunch`, `verificarLaunch` |
| Troca por sessão | `app/api/v1/integrations/moope/entrar/route.ts` | `generateLink` + `verifyOtp` |
| Kinds fechados | `lib/moope/tipos.ts` | `MOOPE_KINDS = ["locadora", "juridico"]` |

Não há `signInWithOAuth` no app. `docs/prd/01-prd-platform-base.md` adia SSO empresarial (SAML, OIDC, Google Workspace) para pós-MVP. O único OAuth de Google no código é o da agenda (`lib/agenda/google/oauth.ts`) — calendário do usuário, não login.

### 2.2 Arquitetura

1. **Pessoa nesta instalação.** Supabase Auth (`auth.users`). Senha. TOTP opcional (`lib/auth/politica-mfa.ts`). A sessão é um par JWT do GoTrue no cookie httpOnly `sb-deskcomm-auth` (`SameSite=Strict`).
2. **Máquina parceira.** `Authorization: Bearer mop_…`. O plaintext aparece uma vez; no banco fica SHA-256 (`moope_connections.inbound_key_hash`). A organização sai da linha da chave, nunca do body (`resolverConexaoPeloBearer`).
3. **Clique “abrir o CRM”.** O parceiro pede `POST /api/v1/integrations/moope/launch` com `{ email, path }`. O CRM devolve uma URL com token HMAC de 90 segundos (`MOOPE_LAUNCH_TTL_SECONDS`). `GET …/entrar?t=` só abre sessão se aquele e-mail **já for membro**. Não cria usuário. A sessão nova é um magic link local (`auth.admin.generateLink`), não um token de um IdP externo.

### 2.3 `global_user_id`

**NÃO EXISTE.** Busca por `global_user` no repositório: zero ocorrências.

A identidade é `auth.users.id`, local deste Supabase. `user_organizations.user_id` aponta para esse id. O único elo entre produtos é a **string de e-mail**, conferida na hora do launch. `moope_connections.partner_tenant_id` é o id do tenant da locadora, não um id de pessoa.

### 2.4 Organizações

Tenant = linha em `organizations`. Pessoa ↔ tenant = `user_organizations` (`role`, `revoked_at`). A org ativa da request é o cookie `active_org` (`lib/auth/org-ativa.ts`).

A conexão com parceiro é **uma por organização** (`unique (organization_id)` em `moope_connections`). `kind` só aceita `locadora` | `juridico`.

### 2.5 Papéis

No banco: `viewer` < `agent` < `manager` < `admin` (`user_organizations`). `requireRole` chama `fn_user_role_in_org`.

`ai_operator` existe só em token efêmero de agente (`lib/auth/types.ts`). Não é papel gravado em `user_organizations`.

`platform_admins` é flag transversal desta instalação (`scope` `full` | `support_readonly`). Não é papel de produto.

Não há papel por produto. Não há ACL de pipeline no MVP (doutrina do `CLAUDE.md`).

### 2.6 Tokens

Quatro coisas diferentes, nenhuma delas é um access token de SSO:

| Token | Forma | Validação |
| --- | --- | --- |
| Sessão humana | JWT do GoTrue | `getUser()` — nunca `getSession()` para autorizar |
| Chave `mop_` | opaca, prefixo + segredo | prefixo no banco + `timingSafeEqual` no SHA-256 |
| Launch | HMAC-SHA256 sobre JSON `{ email, orgId, path, exp }` | `verificarLaunch` com `INTERNAL_SECRET`; TTL 90s; **não é de uso único** |
| Provision | segredo compartilhado `MOOPE_PROVISION_SECRET` | só cria tenant de locadora (`provisionarTenantLocadora`) |

Eventos que o CRM manda usam outro segredo, cifrado, no header `X-Moope-Signature`.

### 2.7 OAuth / OIDC / JWT

- Login de usuário via OAuth/OIDC/SAML: **NÃO EXISTE**.
- JWT de sessão Supabase: **EXISTE**, preso à origem deste CRM.
- Launch: HMAC, sem `iss` / `aud` / `alg`.

### 2.8 Refresh token

**EXISTE** só para a sessão Supabase. `hooks/auth/AuthProvider.tsx` chama `refreshSession()` a cada 40 minutos. `proxy.ts` deixa o `@supabase/ssr` reescrever o cookie quando o access token está perto de expirar.

O launch de 90s **não** tem refresh. Não há refresh token de parceiro.

### 2.9 Sessão

Cookie `sb-deskcomm-auth`: httpOnly, `sameSite: "strict"`, `secure` só se `NEXT_PUBLIC_APP_URL` começa com `https://`. Sessão de outro domínio não é sessão deste CRM. Por isso o consumidor do launch devolve HTML em vez de 302: `SameSite=Strict` derrubaria o cookie numa cadeia de redirect cross-site (`lib/moope/continuar-launch.ts`).

`emailEMembro` (`lib/moope/auth.ts`) lista usuários com `auth.admin.listUsers({ perPage: 200 })` e procura o e-mail **na primeira página**. Não é um diretório de identidade.

### 2.10 Como um produto novo deveria integrar, hoje

O único caminho que o código oferece é o da locadora, e ele abre **o CRM**, não um login compartilhado:

1. Guardar a URL pública deste CRM e uma chave `mop_`.
2. Opcional: `POST /api/v1/integrations/moope/provision` — **só locadora** (slug `loc-`, funil de veículos, agente de locadora).
3. Menu: `POST /launch` com o mesmo e-mail já membro. Sem iframe. Sem criar usuário.
4. Dados: `POST /events` com tipos fechados (`person.upserted`, `contract.changed`, `process.changed`, `debt.changed`).

Não há registro de client OIDC, nem redirect URI, nem API de diretório de usuários.

### 2.11 O SSO atual está desacoplado?

**Não, porque não é SSO.** A ponte também não é uma camada de identidade para N produtos:

- `MOOPE_KINDS` é um check fechado.
- Uma conexão por organização.
- `partner_tenant_id` único no banco inteiro, não por produto.
- O launch assina com o `INTERNAL_SECRET` **desta** instalação. Outro produto não valida esse token.
- Usuários moram no `auth.users` desta instalação. O mesmo e-mail em outro banco é outro id.

### 2.12 O que mudaria para `MEU_ASSESSOR`

`MEU_ASSESSOR` não aparece no código.

**Não recomendado:** enfiar o Assessor como terceiro `kind` de `moope_connections`. Isso faria o CRM dono da identidade do Assessor, o contrário do pedido (produto independente, banco próprio).

**Recomendado, e isto é construção nova, não extensão:**

1. Um emissor de identidade MOOPE que não mora neste repo: OIDC (ou um Supabase Auth compartilhado) com `sub` estável. Esse `sub` é o `global_user_id` que hoje não existe.
2. O CRM e o Assessor viram **clients** desse emissor. O launch de 90s continua válido como atalho legado da locadora; não vira o login do Assessor.
3. Enquanto o emissor não existe, o Assessor autentica no **próprio** banco e guarda `email` + telefone. A coluna `global_user_id` nasce nullable, para o dia em que o emissor existir. Não se copia `auth.users` do CRM.

Nada disso deve ser feito neste repositório na fase 1 do Assessor.

---

## 3. Estado real da integração Zernio

Zernio é um transporte WhatsApp oficial **completo** neste repo. O modelo de tenancy é o oposto do número único do Assessor.

### 3.1 Modelo atual

Um `zernio_account_id` ativo pertence a **uma** `channel_sessions`, que pertence a **uma** `organization_id`.

Índice único, medido em `supabase/migrations/20260820160000_0165_identificador_de_canal_unico_entre_ativos.sql`:

`channel_sessions_zernio_account_id_ativo_unique` em `(zernio_account_id)` onde `archived_at is null`.

O webhook é `POST /api/v1/webhooks/channel/[token]`. O token é `channel_sessions.webhook_path_token`. A organização sai dessa linha **antes** de olhar o telefone do remetente (`app/api/v1/webhooks/channel/[token]/route.ts` → `lib/channels/inbound.ts` `zernioInbound`).

O telefone vira `contacts.phone_number` **dentro daquela org**. Não escolhe usuário de produto.

O protocolo da locadora também proíbe “segundo canal WhatsApp no mesmo número” — a sessão do chip quebra (`protocolo.md`). O número oficial do Assessor **não pode** ser o mesmo `zernio_account_id` já ativo num CRM.

### 3.2 Capacidades

| Capacidade | Estado | Onde |
| --- | --- | --- |
| Webhook + HMAC | EXISTE | `verifyZernioSignature` em `lib/channels/zernio/webhook.ts`. Header `X-Zernio-Signature`. Fail-closed se faltar segredo ou header. |
| Envelope | EXISTE | `lerEnvelopeZernio` em `lib/channels/zernio/envelope.ts` |
| Eventos | EXISTE | `message.received/sent/delivered/read/failed` em `parseZernioInbound`. Edição/apagamento em `parseZernioEdicao`. |
| Persistência | EXISTE, acoplada ao CRM | `ingestZernioInbound` (`lib/channels/zernio/ingest.ts`) grava `contacts`, `conversations`, `messages`. Idempotência: unique `(organization_id, external_id)`, código `23505` → duplicata. |
| Status de entrega | EXISTE | Atualiza `messages.status`. Não rebaixa `read`. Falha grava `error_code: "zernio_error"`. |
| Envio texto/mídia | EXISTE | `zernioAdapter.send` em `lib/channels/adapters/zernio.ts`. Exige `providerConversationId`. Sem thread, lança `zernio_no_conversation`. Telefone **não** endereça texto livre. |
| Template | EXISTE | `zernioAdapter.sendTemplate` abre conversa com `participantId`. CRUD em `lib/channels/zernio/templates.ts`. Espelho local: tabela `meta_templates`. |
| Janela de 24h | EXISTE | `lib/channels/janela.ts`. Capability `zernio`: `freeformOutsideWindow: false`, `requiresTemplates: true` (`lib/channels/capabilities.ts`). |
| Mídia inbound | EXISTE | URL autenticada. `fetchInboundMedia` baixa com Bearer e checagem anti-SSRF. Sobe no bucket `whatsapp-media`. Falha emite `media.persist_requested`; worker retenta até 5 (`lib/event-log/drain.ts`). |
| Credenciais | EXISTE | `lib/channels/zernio/credentials.ts`. Por `(organizationId, accountId)`. Fallback de env `ZERNIO_API_BASE_URL`, `ZERNIO_ACCOUNT_ID`, `ZERNIO_API_KEY` — **não** estão no Zod de `lib/env.ts`. |
| Saúde | EXISTE | `checkHealth` + cron `channel-health`. Avisos em `lib/channels/zernio/avisos.ts` (`agent_inbox_items`). |
| Arquivo cru do webhook | EXISTE | `webhook_events_log` via `lib/channels/arquivo-de-webhook.ts` |
| Fila dedicada Zernio | NÃO EXISTE | O retry de ingestão é o retry HTTP do provedor (500). Envio que falha vira `failed` e não é reenviado em geral. Falta de credencial deixa `queued` (`zernio_not_configured`) e o agent-engine reagenda. |
| Campanha fria pela Zernio | PARCIAL | `enviarWhatsappDaCampanha` só chama `sendTemplate` quando `provider === "meta_cloud"`. Zernio cai no `send`, que exige thread. Inbox com template funciona. |
| Grupos | NÃO EXISTE | `resolveRecipient` devolve null para grupo. |
| Roteamento de muitos usuários pelo mesmo número | NÃO EXISTE | ver 3.3 |

### 3.3 Identidade do remetente

`resolveZernioIdentity` (`lib/channels/zernio/webhook.ts`):

- Âncora preferida: `businessScopedUserId` (BSUID).
- Senão: `phoneNumber` em E.164 com `+`.
- `whatsappUsername` é só exibição. Nunca é âncora.

O comentário no arquivo é a regra do provedor: quem usa username pode escrever **sem expor telefone**. `phoneNumber` vem ausente. Ler só o telefone “funcionaria hoje e criaria contato órfão amanhã”.

`waIdentityFrom` grava BSUID como `lid:` (reuso do prefixo opaco do WAHA). Não existe prefixo `bsuid:`.

`lib/channels/phone-variants.ts` (nono dígito brasileiro) **não** é chamado pelo ingest da Zernio. O telefone é gravado como chegou.

`provider_conversation_id` é o id do fio na Zernio. Sem gravá-lo, responder texto livre é impossível: o endpoint que aceita telefone exige template.

### 3.4 Acoplamento ao CRM

Acoplado, e não deve ser a camada de identidade do Assessor:

- `ingestZernioInbound` — contato, conversa, mensagem, lead.
- `aplicarEfeitosPosEntrada` (`lib/channels/pos-entrada.ts`) — opt-out, `garantirLeadDaConversa`, dispara o agente do CRM.
- `sendMessageHandler` (`app/api/v1/messages/_handler.ts`) — a linha de `messages` nasce no CRM; o adapter só entrega.

Puro, copiável sem depender do CRM:

- `verifyZernioSignature`, `parseZernioInbound`, `parseZernioEdicao`, `resolveZernioIdentity`, `lerEnvelopeZernio`, `zernioMediaFetchInit`.
- `zernioAdapter` (`send`, `sendTemplate`, `fetchInboundMedia`, `checkHealth`).
- `zernioTemplateOps`.

---

## 4. Componentes reutilizáveis

### A — Compartilhar (infraestrutura do ecossistema)

Ainda **não existe** um pacote compartilhado. Estes são os candidatos, se um dia houver um repo de plataforma. Até lá, copiar é mais seguro do que importar este CRM.

| Candidato | Por quê |
| --- | --- |
| Contrato HMAC de webhook (`verifyZernioSignature`) | Puro, sem banco |
| Parser de identidade Zernio | Já trata BSUID vs telefone |
| Adapter HTTP Zernio | O CRM não deveria ser o único cliente do provedor |
| Emissor OIDC futuro | Não existe; é o que falta para A de verdade |

### B — Reutilizar / copiar no início (sem dependência de runtime do CRM)

| Peça | Arquivo | Cuidado |
| --- | --- | --- |
| Parser e adapter Zernio | `lib/channels/zernio/*`, `lib/channels/adapters/zernio.ts` | Copiar as funções puras. Não importar `ingest.ts`. |
| Gateway de modelo | `lib/ai/gateway.ts` | Strings `anthropic/…`, `openai/…`. Google não entra neste wrapper. |
| Registry BYOK | `lib/agent-engine/edge/llm/providers.ts` | É o caminho de produção do agente. |
| Embedding | `lib/ai/embed.ts` | `openai/text-embedding-3-small`, 1536 dims. |
| Chunker | `lib/ai/rag/chunker.ts` | |
| Extratores | `lib/ai/rag/extractors/` | PDF e DOCX sim. Imagem não extrai texto (ver seção 6). |
| Storage de documento | `lib/ai/knowledge/storage/` | Interface `DocumentStorage`; R2 ou bucket `ai-policy`. |
| Drain genérico | `lib/event-log/drain.ts` | O loop é genérico; os handlers não são. |
| Fila com `SKIP LOCKED` | `lib/agent-engine/queue/queue.ts` | O vocabulário de jobs é do CRM. |
| Política de ação | `lib/ai/acoes/autorizar.ts` | A ideia (ALLOW / DENY / REQUIRE_CONFIRMATION). A lista de ações é do CRM. |

### C — Integrar por API (continua no dono)

| Capacidade | Dono | Contrato que já existe |
| --- | --- | --- |
| Contato, funil, conversa do CRM | CRM | `POST /api/v1/integrations/moope/events` e tools `crm_*` — estas últimas são MCP **interno**, não API pública do Assessor |
| Retrato de locação, boleto, multa | Locadora | `lib/moope/cliente-locadora.ts`; o protocolo diz que as rotas de leitura nascem no repo da locadora |
| Financeiro / frotas / contratos como produto | Fora deste repo | **NÃO EXISTE** cliente aqui, salvo as tools `moope_consultar_*` que chamam a locadora |

O Assessor não deve ler `crm_leads`, `contacts` ou `messages` do CRM. Se um dia `consultar_crm` existir, o contrato é HTTP com chave de parceiro, no mesmo espírito de `mop_`, com a org resolvida da chave.

### D — Não reutilizar

| Peça | Motivo |
| --- | --- |
| `ingestZernioInbound` | Cria contato e lead |
| `aplicarEfeitosPosEntrada` | Acorda o agente do CRM |
| Tools `crm_*` e `moope_*` | Vocabulário de funil, handoff, campanha, locadora |
| `runAgent` / `inbound-turn` | Prompt, histórico e side effects são de conversa de vendas |
| `user_organizations` + `requireRole` | Papéis de atendente, não de workspace pessoal |
| Launch HMAC de 90s | Abre sessão **deste** CRM |
| `memoria-da-org` / `lead_notes` | Memória da empresa que atende, não da pessoa que pede um lembrete |
| Campanhas, opt-out de lista, warm-up anti-ban | Número de cliente, não o número oficial do produto |
| White-label, onboarding de VPS, `install.sh` | O Assessor, se for SaaS com plano, não herda o eixo self-host |

---

## 5. Infraestrutura existente

Lido em `package.json`, `docker-compose.prod.yml`, `lib/env.ts` e nos módulos citados. Versões são os ranges do `package.json`, não o pin do lockfile.

| Camada | O que é | Evidência |
| --- | --- | --- |
| Backend | Next.js `^16.3.1` Route Handlers em `app/api/v1/` | `package.json` |
| Frontend | App Router, React `^19.2.8`, TypeScript `^6.0.3` | `app/app/` |
| Banco | Supabase / Postgres. **Não** é serviço do `docker-compose.prod.yml` | doutrina + ausência de serviço `db` no compose |
| Auth | Supabase Auth via `@supabase/ssr` `^0.12.4`, `@supabase/supabase-js` `^2.112.3` | `lib/supabase/` |
| Storage de mídia WhatsApp | Bucket privado `whatsapp-media` | `lib/messaging/media/persistir.ts` |
| Storage de documento | R2 se configurado (`R2_BUCKET_KNOWLEDGE`, default `moope-knowledge`); senão bucket Supabase `ai-policy`. Não existe bucket chamado `knowledge` | `lib/ai/knowledge/storage/resolver.ts` |
| Outros buckets | `brand-logos`, `skill-assets`, `lgpd-exports` | |
| Fila durável de agente | Tabela `job_queue`, `FOR UPDATE SKIP LOCKED` | `lib/agent-engine/queue/queue.ts` |
| Fila de efeitos | Tabela `event_log` + `drainEventLog` | `lib/event-log/drain.ts` |
| Redis | Efêmero. Rate limit e debounce. **Não** é a fila de jobs. Fallback em memória se faltar Upstash | `docker-compose.prod.yml` (`redis` + `srh`); `lib/ai/dispatcher/rate-limit.ts` |
| Worker | Imagem `deskcomm-worker`. `pnpm exec tsx workers/agent-worker/main.ts` | `Dockerfile.worker` |
| Cron | Serviço `scheduler`. Crontab faz curl em `http://app:3000/api/v1/cron/…` com `INTERNAL_SECRET` | `docker/scheduler/entrypoint.sh` |
| Cache | Não há cache de aplicação além do Redis de rate limit | |
| Logs | `lib/logger.ts` — linha JSON | |
| Observabilidade | Sentry 10 (`SENTRY_DSN`), `beforeSend` higienizado. `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts` | |
| Uploads | Knowledge: `POST app/api/v1/ai/knowledge/sources/upload/route.ts`. Mídia: rota de conversa + persistência inbound | |
| Arquivos | PDF robusto, DOCX, MD, TXT. OCR só Tesseract se `OCR_PROVIDER=tesseract` | `lib/ai/rag/extractors/`, `lib/ai/rag/ocr/resolver.ts` |
| Vetor | Extensão `vector`. Coluna `ai_chunks.embedding vector(1536)`. Índice ivfflat cosine. RPC `retrieve_top_k_chunks` | `supabase/baseline.sql`. O baseline **não** cria a extensão; o teste cria antes (`scripts/test-db.sh`, imagem `pgvector/pgvector:pg17`) |
| WhatsApp legado | WAHA Plus no compose (`devlikeapro/waha:latest-2026.7.2`) | Não é o caminho do número oficial |
| Proxy | Caddy no compose; em VPS com Traefik próprio, o segundo arquivo é `docker-compose.traefik.yml` | |

Compose de produção: `app`, `worker`, `waha`, `redis`, `srh`, `scheduler`, `caddy`. É uma instalação por cliente, multi-tenant por dentro.

Crons que interessam ao Assessor só como referência de padrão, não como código a ligar: `event-log-drain` (1 min), `demanda-reminders` (5 min), `kb-conversations-batch` (03:30), `channel-health` (5 min). `agent-dispatcher` é no-op permanente; o turno do agente sai da `job_queue`.

---

## 6. IA / RAG / embeddings existentes

Dois runtimes. O de produção no WhatsApp é `lib/agent-engine` + `job_queue`. `lib/ai/runtime/agent.ts` (`runAgent`) ainda atende teste e uma rota interna. O cron que disparava esse segundo caminho é no-op.

| Item | Estado | Onde |
| --- | --- | --- |
| LLM — gateway Vercel | EXISTE | `gatewayConfig` / `resolveLanguageModel` em `lib/ai/gateway.ts`. Usado pelo bot antigo, sentimento e embedding. |
| LLM — Anthropic | EXISTE | Gateway e `createDefaultRegistry()` em `lib/agent-engine/edge/llm/providers.ts` |
| LLM — OpenAI | EXISTE | Idem. Embedding é só OpenAI. |
| LLM — OpenRouter | EXISTE | Cliente compatível com OpenAI. Catálogo: `lib/ai/catalogo/openrouter.ts`. Não é caminho de embedding. |
| LLM — Google | PARCIAL | No registry do agent-engine e em `buildModel`. **Não** entra em `resolveLanguageModel`. Sem chave de plataforma. |
| Prompts | EXISTE, sem store único | `renderSystemPrompt` (`lib/ai/render-system-prompt.ts`); coluna `ai_agent_versions.system_prompt`; montagem em `lib/agent-engine/agent/inbound-turn.ts` |
| Agente | EXISTE | `workers/agent-worker/main.ts` → `inbound-turn`, `followup-turn`, `case-reply-turn`, `operator-turn`, `copilot-turn` |
| Tools / function calling | EXISTE | AI SDK `tool()` em `lib/ai/runtime/tools.ts`. Catálogo real: `lib/mcp/tools/`. Prefixo `crm_` e `moope_`. Não existem `buscar_memoria`, `criar_lembrete`, `criar_tarefa` com esses nomes. O análogo de tarefa é `create_task` na política, com executor que vira demanda do CRM. |
| RAG | EXISTE | `buscarConhecimento` em `lib/ai/knowledge/busca.ts`. Por agente: `ai_agents.active_kb_version_id`. |
| Embeddings | EXISTE | 1536, `text-embedding-3-small`. Chunks em **pgvector**. Notas de lead em **jsonb**, cosseno na aplicação (`lib/agent-engine/agent/lead-notes-recall.ts`). |
| Vector search | EXISTE, outro nome | `retrieve_top_k_chunks`. **`match_knowledge` NÃO EXISTE.** |
| Documentos | PARCIAL | PDF, DOCX, MD, TXT. Imagem: `extractImagem` devolve texto vazio. Visão LLM existe à parte (`lib/ai/knowledge/visual/analisar.ts`), não como OCR. |
| OCR | PARCIAL | Tesseract (`por+eng`) se `OCR_PROVIDER=tesseract`. Tipo `"vision"` no enum cai em `none` (`lib/ai/rag/ocr/resolver.ts`). |
| Memória | PARCIAL | Memória da **organização** (`lib/ai/memoria-da-org.ts`, tools `crm_get_org_memory` / `crm_save_org_memory`). Notas do lead. Resumo rolante da conversa (`compaction.ts`). Não há memória pessoal por usuário de produto. |
| Automações | EXISTE | `lib/automation/engine.ts`, tabelas `automation_rules`. Regras de CRM, não do Assessor. |
| Jobs | EXISTE | `job_queue`: `inbound_turn`, `followup_turn`, `watchdog`, `flywheel`, `case_reply_turn`, `operator_turn`, `copilot_turn` |
| Scheduler | EXISTE | `lib/agent-engine/cron/scheduler.ts` dentro do worker, e o crontab Docker |
| Filas / workers | EXISTE | `event_log` + handlers em `lib/event-log/register-handlers.ts` (RAG, mídia, LGPD, sentimento, automação, outbound MOOPE) |
| Confirmação de ação sensível | PARCIAL | `authorizeAiAction` em `lib/ai/acoes/autorizar.ts`. Vereditos: `ALLOW`, `DENY`, `REQUIRE_CONFIRMATION`, `REQUIRE_HUMAN`. Ausência de regra **não** vira ALLOW. Executores reais só para `move_lead_stage` e `create_task` (`lib/ai/acoes/executar.ts`). O loop `generateText` **não** passa por essa política; as tools MCP têm outro portão (papel, escopo de funil). |

Tools reais, por família (nomes no catálogo, não em comentário): funil (`crm_list_leads` … `crm_move_lead_stage`), contatos, conversas, agenda (`crm_book_appointment`, `crm_find_free_slots`, …), follow-up (`crm_schedule_followup`), conhecimento (`crm_search_knowledge`), operação de tenant, e um bloco grande `moope_*` da locadora (`moope_consultar_financeiro`, `moope_consultar_documentos`, etc.). Envio WhatsApp e handoff estão em `BLOCKED_TOOL_IDS` no runtime antigo — o harness de produção trata isso à parte.

---

## 7. Gaps

O que a visão do Assessor pede e este repo não tem:

| Pedido | Gap |
| --- | --- |
| Produto independente | Não há segundo app, segundo banco, nem pacote compartilhado |
| `global_user_id` | Não existe |
| Um número, muitos usuários | Zernio está modelado como uma conta = uma org. O telefone vira contato, não usuário |
| Pareamento quando não há telefone | O parser já vê o caso (BSUID). Ninguém mapeia BSUID → conta de produto |
| Memória pessoal | Só memória de org e nota de lead |
| Documento do usuário com busca | RAG é base de conhecimento **do agente de vendas**, filtrada por `organization_id` + `kb_version_id` |
| Lembrete / tarefa / agenda pessoais | Agenda e `demanda-reminders` são do funil comercial |
| Tools `buscar_memoria`, `criar_lembrete`, … | Não existem com esse contrato |
| `consultar_crm` / frotas / financeiro como tools do Assessor | As tools `moope_*` são do agente **do CRM** falando com a locadora |
| Plano / assinatura | Não há billing |
| Workspace pessoal vs empresarial com membros | `organizations` + papéis de atendente. Não há workspace “Pessoal / MOOPE / Empresa X” por pessoa |
| Isolamento A não vê memória de B no mesmo número | O isolamento atual é por `organization_id` do **dono do chip**, não por remetente |

---

## 8. Arquitetura recomendada

Baseada só no que o código prova que funciona, e no que ele prova que não dá para compartilhar.

```
┌─────────────────────┐     OIDC (ainda não existe)     ┌──────────────────┐
│  Emissor MOOPE      │◀───────────────────────────────▶│  CRM (este repo) │
│  sub = global_user  │                                 │  banco próprio   │
└─────────┬───────────┘                                 └────────▲─────────┘
          │                                                       │ HTTP mop_
          │                                                       │ (futuro)
          ▼                                                       │
┌─────────────────────────────────────┐                           │
│  MOOPE Meu Assessor                 │───────────────────────────┘
│  app próprio · API própria          │
│  Postgres próprio · pgvector        │
│  worker + scheduler próprios        │
│  storage próprio (R2)               │
└─────────┬───────────────────────────┘
          │ webhook HMAC + send/sendTemplate
          ▼
        Zernio  ←  um zernio_account_id SÓ do Assessor
          │
          ▼
   número oficial “MOOPE Meu Assessor”
```

Decisões que o código empurra:

1. **Repo e banco separados.** Importar `ingestZernioInbound` ou `user_organizations` acopla o Assessor ao funil. Copiar o parser e o adapter.
2. **Conta Zernio exclusiva.** O índice único do CRM impede o mesmo `zernio_account_id` ativo em duas orgs, e o protocolo diz que dois canais no mesmo número quebram a sessão. O número do Assessor não entra em `channel_sessions` de instalação nenhuma.
3. **Identidade do WhatsApp mora no Assessor.** Tabela de vínculo `(e164 | bsuid) → user_id`, única no produto inteiro. Não no CRM.
4. **Workspace é o tenant do Assessor.** Todo fato, documento, tarefa e chunk leva `workspace_id`. RLS no estilo `tenant_isolation_*`, com a função de membership do Assessor — a mesma doutrina, outro banco.
5. **Agente com tools no backend**, no padrão que já funciona aqui: modelo via AI SDK, tools nomeadas, fila Postgres, worker. A lista de tools é nova. A política de “sem regra não é ALLOW” vale a pena copiar.
6. **SSO fica fora do MVP de conversa.** Coluna `global_user_id` nullable. Login local (e-mail + sessão própria) até existir o emissor. Não usar o launch de 90s como se fosse SSO.
7. **CRM, frotas e financeiro só por HTTP**, no padrão já provado: bearer cujo hash resolve o tenant, nunca body, nunca FK cruzando banco.

Frontend do Assessor, no MVP, pode ser mínimo: parear o WhatsApp, ver lembretes e documentos. A interface cotidiana é o WhatsApp, como pedido.

---

## 9. Modelo inicial de dados sugerido

Banco **novo**. Nomes abaixo são proposta, não schema deste CRM. Toda tabela de conteúdo leva `workspace_id`. Nada aponta para `crm_leads` ou `contacts`.

| Tabela | Papel | Único que importa |
| --- | --- | --- |
| `users` | Pessoa do Assessor. `email`, `global_user_id` nullable | `email`; `global_user_id` quando preenchido |
| `sessions` | Sessão do app (se não for o cookie de um Auth externo) | |
| `whatsapp_identities` | Vínculo com o número oficial | `phone_e164` único; `bsuid` único; ambos nullable, um dos dois obrigatório |
| `workspaces` | Pessoal, MOOPE, Empresa X. `kind`: `personal` \| `org` | |
| `workspace_members` | `user_id`, `role` (`owner`, `member`, `viewer`) | `(workspace_id, user_id)` |
| `conversations` | Um fio Zernio por identidade | `provider_conversation_id` |
| `messages` | Texto e ponteiro de mídia. `direction`, `status`, `external_id` | `(external_id)` — um número, um espaço de id |
| `documents` | Original no storage. `mime`, `storage_key`, `sha256` | |
| `document_chunks` | Texto + `embedding vector(1536)` | índice por `workspace_id` |
| `memories` | Fato / nota / decisão. Texto + embedding opcional | |
| `tasks` | Tarefa. `status`, `due_at` | |
| `appointments` | Compromisso. `starts_at`, `ends_at` | |
| `reminders` | `fire_at`, `status`, `payload` | índice `(status, fire_at)` |
| `agent_jobs` | Fila do turno, no espírito de `job_queue` | |
| `webhook_events` | Corpo cru, para retry e auditoria | |

Regra de roteamento, que o CRM não tem: ao chegar mensagem, achar `whatsapp_identities`. Sem vínculo → não cria memória; responde pedindo pareamento (código, ou link). Com vínculo → workspace default da pessoa (o pessoal), a menos que a frase nomeie outro workspace dela.

Documento e memória **nunca** são consultados sem `workspace_id` no predicado, mesmo com service role. É a mesma regra que este CRM já paga caro quando esquece (`CLAUDE.md`: service role bypassa RLS).

---

## 10. Fluxo WhatsApp completo

```
WhatsApp
  → Zernio
  → POST /webhooks/zernio   (HMAC, segredo do Assessor, não o do CRM)
  → verifyZernioSignature          [copiado]
  → parseZernioInbound             [copiado]
  → resolveZernioIdentity          [copiado]
  → whatsapp_identities
       sem match → resposta de pareamento, fim
       match     → user_id
  → workspace default (ou o nomeado)
  → grava messages (idempotente por external_id)
  → se houver anexo: fetchInboundMedia → storage → documents (status=pending)
  → enfileira agent_job
  → worker
       histórico curto desta conversation
       tools, todas com workspace_id preso no servidor:
         buscar_memoria, buscar_documentos,
         criar_tarefa, criar_compromisso, criar_lembrete,
         guardar_documento
       ação que manda mensagem a terceiro, ou que apaga, exige confirmação
  → texto de resposta
  → zernioAdapter.send(providerConversationId)   [janela aberta]
     ou sendTemplate                             [janela fechada — lembrete no dia seguinte]
  → Zernio
  → WhatsApp
```

O lembrete não nasce no turno. O tool grava `reminders.fire_at`. O scheduler (o mesmo padrão do crontab que faz curl, ou um loop no worker) acorda linhas vencidas e chama `send` / `sendTemplate`. Sem `provider_conversation_id` guardado, o texto livre falha — isso já está escrito no cabeçalho de `lib/channels/zernio/webhook.ts`.

Consulta “qual notebook comprei” é `buscar_documentos`: embed da pergunta, `retrieve` filtrado por `workspace_id`, não por nome de arquivo. O RPC atual do CRM (`retrieve_top_k_chunks`) filtra por org e versão de KB; o do Assessor filtra por workspace. A matemática (cosseno, 1536) pode ser a mesma.

---

## 11. Estratégia de isolamento multi-tenant

O CRM isola por `organization_id` do dono do canal. No Assessor o canal é um só. O isolante é o **workspace**, resolvido a partir do remetente, nunca a partir de um campo que o modelo possa inventar.

1. `whatsapp_identities.phone_e164` e `bsuid` são únicos no produto. Duas pessoas não compartilham a mesma âncora.
2. Toda tool recebe `workspace_id` injetado pelo worker. O modelo não escolhe o id. Pode, no máximo, escolher entre workspaces dos quais o `user_id` é membro — a lista vem de query, não do texto livre.
3. RLS: `workspace_id in (select workspace_id from workspace_members where user_id = auth.uid())`. Service role do worker filtra explicitamente, como este CRM já exige.
4. Embedding search carrega o filtro no SQL, não depois. Um top-k global vaza o chunk do vizinho antes do corte na aplicação.
5. Membro de workspace empresarial vê o que o papel permite. Workspace `personal` tem um membro só. Isso não existe hoje; é schema novo.
6. Log de tool inclui `user_id` + `workspace_id` + nome da tool. Sem corpo de documento no log (o CRM já trata telefone e documento como dado que não vai para o Sentry).

Pessoa A e pessoa B no mesmo número oficial não compartilham linha de memória, documento ou tarefa. A única tabela global é a de identidades WhatsApp, e ela só guarda a âncora e o `user_id`.

---

## 12. Estratégia de segurança

Herdar o que este código já trata como não negociável:

- Webhook: HMAC com `timingSafeEqual`, sem segredo = recusa. Corpo cru arquivado. 500 só quando a gravação falhou e o provedor deve tentar de novo; evento desconhecido = 200.
- Bearer de API entre produtos: plaintext uma vez, SHA-256 no banco, organização da chave, nunca do body. Nunca na query string.
- Sessão: `getUser()` (ou o equivalente do emissor futuro). Cookie httpOnly, `SameSite=Strict` se o app for a origem da sessão.
- Tool sensível: lista fechada. Sem política = DENY (`authorizeAiAction` já faz isso). Enviar mensagem para terceiro, apagar documento, chamar CRM/financeiro: `REQUIRE_CONFIRMATION` com pedido persistido, no espírito de `lib/ai/acoes/pedidos.ts`.
- Download de mídia da Zernio: anti-SSRF já está em `fetchInboundMedia`. Copiar a checagem, não “baixar a URL que veio”.
- Storage privado. URL assinada curta. PDF original não vai para o prompt inteiro; vão chunks.
- Pareamento: código de curta duração, não “me manda seu e-mail” como prova. Quem manda o código no WhatsApp prova a posse do aparelho; o e-mail prova a conta. Os dois juntos ligam a identidade.
- Não logar telefone, corpo de NF, nem token.

O launch HMAC de 90s **não** entra nessa lista. Ele não é de uso único e assina com o segredo interno do CRM.

---

## 13. Estratégia de integração entre produtos

O padrão que já funciona é o de `docs/integrations/moope/protocolo.md`:

- Cada produto é dono das suas tabelas.
- Quem chama apresenta bearer.
- Evento tem `type` + `external_id` idempotente.
- Falha de saída fica em fila e o drain tenta de novo (`event_log`).
- Leitura de cadastro alheio é HTTP, falha fechada (o CRM já devolve “locadora indisponível” em vez de chutar).

Para o Assessor, na ordem:

1. **Nenhuma integração no MVP.** As cinco frases não precisam do CRM.
2. Quando `consultar_crm` existir, o Assessor é **cliente** da API do CRM, com chave própria. Não é um `kind` novo em `moope_connections` sem desenho: aquele check é `locadora | juridico`, uma conexão por org, provisionamento hard-coded de locadora.
3. O CRM não recebe webhook da Zernio do número oficial. Se o CRM precisar avisar alguém, ele chama o Assessor (`POST /messages` com idempotency key), e o Assessor fala com a Zernio. Um chip, um dono do transporte.
4. Frotas e financeiro seguem o mesmo contrato quando esses produtos tiverem API. As tools `moope_consultar_financeiro` de hoje falam com a **locadora**, não com um produto Financeiro. Não reutilizar o nome como se o produto já existisse.

---

## 14. MVP recomendado

O menor corte que prova as cinco frases, com texto e anexo. Sem SSO, sem plano, sem CRM, sem workspace empresarial com vários membros.

**Dentro:**

- Um número Zernio exclusivo.
- Usuário criado no app do Assessor (e-mail + senha, ou magic link local).
- Pareamento: o app mostra um código; a pessoa manda o código no WhatsApp; grava `phone_e164` e, se vier, `bsuid`.
- Um workspace pessoal por usuário. Coluna pronta para outros, sem UI de convite.
- Ingestão: texto e um anexo (PDF ou imagem).
- Guarda: original no storage + texto extraído (PDF via o extrator que já existe; imagem via o modelo de visão, porque OCR de imagem **não** está ligado).
- Chunk + embedding 1536 no Postgres do Assessor.
- Três tools: `guardar` (memória ou documento), `criar_lembrete`, `buscar`.
- Agenda no MVP = lembrete com data, não calendário completo. A frase “agenda isso” grava `appointments` de um campo só (`starts_at` + título) **ou** cai no lembrete, se não houver hora de fim. Melhor uma tabela `appointments` mínima do que prometer Google Calendar.
- Resposta sempre pelo fio Zernio já gravado.
- Worker único que consome a fila e o vencimento de lembretes.

**Fora:**

- Login MOOPE, billing, membros, `consultar_crm`, confirmação elaborada (no MVP a única ação externa é responder a própria pessoa), campanha, template além do estritamente necessário para lembrete fora da janela de 24h.

**As cinco frases:**

| Frase | O que tem que acontecer de verdade |
| --- | --- |
| “Guarda isso.” | Texto ou anexo vira `memories` ou `documents` no workspace. Resposta confirma o que guardou, sem inventar campo. |
| “Me lembra disso.” | `reminders.fire_at` no futuro. Um processo acorda e a Zernio entrega. Prova: o WhatsApp chega sem ninguém clicar. |
| “Agenda isso.” | `appointments` com início. Consulta “o que tenho amanhã” lê a tabela, não o histórico do chat. |
| “Encontre aquilo que te mandei.” | Busca vetorial no workspace, com o anexo já indexado. A pergunta não repete o nome do arquivo. |
| “Me explique / resuma isso.” | O texto extraído (ou a visão, se for foto) entra no turno. A resposta cita que veio do arquivo, não de memória genérica. |

Critério de aceite: as cinco no mesmo número, com duas contas pareadas, e a busca da conta A não devolve documento da conta B.

---

## 15. Riscos técnicos

| Risco | Por que é real aqui |
| --- | --- |
| Tratar o launch de 90s como SSO | O protocolo e o código dizem o contrário. Integrar o Assessor por aí prende a identidade ao `auth.users` de uma instalação de CRM. |
| Ligar o número oficial numa `channel_sessions` do CRM | O índice único e a regra “um número, um canal” quebram os dois produtos. |
| Identificar só por telefone | `resolveZernioIdentity` prefere BSUID. Username não manda `phoneNumber`. Sem pareamento, o usuário fica órfão. |
| Janela de 24h no lembrete | Texto livre exige `providerConversationId` e janela aberta. Lembrete no dia seguinte pode precisar de template aprovado. O CRM já marca `requiresTemplates: true` para Zernio. |
| Copiar `ingestZernioInbound` | Cria lead e acorda agente de vendas. |
| Busca vetorial sem filtro no SQL | O RPC do CRM filtra org **dentro** da função. Repetir o filtro só na aplicação vaza. |
| Service role sem `workspace_id` | Mesmo buraco documentado neste CRM. |
| Embedding travado em 1536 / OpenAI | Trocar o modelo quebra o recall. O CRM já trata isso como contrato (`tests/unit/pontos-de-ia-completude.test.ts`). |
| Imagem sem OCR | `extractImagem` não lê texto. Nota fiscal fotografada depende de visão, que existe só no fluxo de knowledge visual do CRM, não no extrator. |
| `emailEMembro` página de 200 | Irrelevante se o Assessor não usar essa função. Citado para ninguém “reaproveitar” o diretório. |
| Dois runtimes de agente | Copiar os dois (`runAgent` e `inbound-turn`) duplica política. Um worker, um loop. |
| Billing inexistente | Não bloqueia o MVP das cinco frases. Bloqueia “plano próprio” se isso for critério de lançamento. |

---

## 16. Ordem recomendada de implementação

Sem mexer neste repo.

1. **Repo novo, Postgres novo, pgvector.** App mínimo de login local e um workspace pessoal.
2. **Conta Zernio exclusiva** + webhook com o parser copiado + gravação de `messages` e `provider_conversation_id`. Eco: responder “recebi” no mesmo fio.
3. **Pareamento** telefone/BSUID → usuário. Teste com duas contas no mesmo número. Este é o primeiro teste que o CRM não consegue fazer.
4. **Tool `guardar` + `buscar`** para texto. Prova “guarda isso” / “encontra aquilo” sem arquivo.
5. **Anexo PDF.** Storage, extrator, chunk, embed, busca. Depois foto, com visão — não com o OCR atual.
6. **`criar_lembrete` + scheduler** que entrega de verdade, inclusive o caso fora da janela (template ou limitação explícita).
7. **`appointments` mínimo** para “agenda isso”.
8. Só então o agente deixa de ser um classificador de três intenções e ganha as tools nomeadas, com política DENY por omissão.
9. **Emissor de identidade** (outro projeto) e preenchimento de `global_user_id`. O CRM vira client depois, em mudança própria — fora da fase 1 do Assessor.
10. **API entre produtos**, começando por uma leitura idempotente no CRM, nunca por tabela.

---

## Tabela

| Componente | Existe hoje? | Onde? | Reutilizar? | Ação recomendada |
| --- | --- | --- | --- | --- |
| SSO / OIDC / `global_user_id` | Não | — | Não | Construir emissor à parte. Não estender o launch. |
| Sessão Supabase do CRM | Sim | `lib/supabase/server.ts`, `lib/auth/server.ts` | Não | O Assessor tem sessão própria. |
| Launch HMAC 90s | Sim | `lib/moope/launch.ts` | Não | Permanece atalho da locadora → CRM. |
| Chave `mop_` + eventos | Sim | `lib/moope/auth.ts`, `protocolo.md` | Como contrato, não como código | Futuro `consultar_crm` imita esse desenho. |
| Papéis viewer…admin | Sim | `user_organizations` | Não | Papéis novos em `workspace_members`. |
| Parser Zernio (HMAC, identidade, eventos) | Sim | `lib/channels/zernio/webhook.ts` | Copiar | Levar para o Assessor sem `ingest.ts`. |
| Adapter send / template / mídia / health | Sim | `lib/channels/adapters/zernio.ts` | Copiar | Conta Zernio exclusiva do Assessor. |
| Ingestão que cria contato e lead | Sim | `lib/channels/zernio/ingest.ts` | Não | Substituir por roteamento phone/BSUID → user. |
| Um número, muitos usuários | Não | Índice único em `channel_sessions` | — | Número fora de qualquer CRM. |
| Normalização do 9º dígito | Sim, noutro canal | `lib/channels/phone-variants.ts` | Copiar com cuidado | O ingest Zernio não usa. Decidir no pareamento. |
| Templates | Sim | `lib/channels/zernio/templates.ts` | Copiar o client | Um template de lembrete no WABA do número oficial. |
| Fila `event_log` | Sim | `lib/event-log/drain.ts` | Copiar o padrão | Fila no banco do Assessor. |
| Fila `job_queue` | Sim | `lib/agent-engine/queue/queue.ts` | Copiar o padrão | Jobs do Assessor, não os kinds do CRM. |
| Scheduler Docker | Sim | `docker/scheduler/entrypoint.sh` | Copiar o padrão | Só o cron de lembrete no MVP. |
| Redis | Sim | compose `redis` + `srh` | Opcional | Não é fila. MVP pode nascer sem. |
| Gateway LLM | Sim | `lib/ai/gateway.ts`, `lib/agent-engine/edge/llm/providers.ts` | Copiar | Um registry só. |
| Tools do agente | Sim, de CRM | `lib/mcp/tools/` | Não | Tools novas, workspace preso no servidor. |
| Política ALLOW/DENY/CONFIRM | Parcial | `lib/ai/acoes/autorizar.ts` | Copiar a regra | Lista de ações do Assessor. Sem regra = DENY. |
| RAG pgvector 1536 | Sim | `ai_chunks`, `retrieve_top_k_chunks` | Copiar a técnica | Filtro por `workspace_id`, não por org do CRM. |
| Extrator PDF/DOCX | Sim | `lib/ai/rag/extractors/` | Copiar | |
| OCR de imagem | Parcial | `lib/ai/rag/ocr/resolver.ts` | Não basta | Visão no MVP de foto; Tesseract não lê o anexo de imagem. |
| Memória pessoal | Não | `org_memory_*`, `lead_notes` são outra coisa | Não | Tabela `memories` nova. |
| Agenda | Sim, comercial | tools `crm_*appointment`, Google Calendar | Não | `appointments` mínimo no Assessor. |
| Lembrete | Parcial | cron `demanda-reminders` | Não | `reminders` + entrega Zernio. |
| Storage R2 / Supabase | Sim | `lib/ai/knowledge/storage/` | Copiar a interface | Bucket do Assessor. |
| Billing / plano | Não | — | — | Fora do MVP das cinco frases. |
| WAHA | Sim | compose + `lib/waha/` | Não | Número oficial é Zernio. |

---

## BLOQUEADORES ANTES DA FASE 1

Só o que impede começar. O resto da lista acima é trabalho, não bloqueio.

1. **Não existe identidade global, e o launch não a substitui.** Começar o Assessor **não** depende de mudar este CRM. Depende de uma decisão escrita: o MVP autentica no banco novo, e o SSO fica para depois. Sem essa decisão, a fase 1 tende a “integrar o SSO” num código que não é SSO — e isso prende o produto ao `auth.users` de uma VPS. A decisão desbloqueia. A implementação do IdP não é pré-requisito das cinco frases.

2. **O número oficial precisa de uma conta Zernio que não esteja ativa em `channel_sessions` de nenhum CRM.** Enquanto o `zernio_account_id` estiver ligado a uma instalação, o índice único e a regra de um canal por número impedem o Assessor de receber nesse chip. Isso não é mudança de código deste repo; é escolha de conta. Sem a conta exclusiva, o webhook do MVP não tem onde morar.

3. **A frase “o telefone identifica o usuário” é falsa para parte do tráfego.** O parser já documenta: `phoneNumber` pode vir vazio e a âncora vira BSUID. Fase 1 sem fluxo de pareamento (código no app + mensagem no WhatsApp, gravando telefone **e** BSUID) não consegue cumprir o exemplo “me lembra amanhã”. O pareamento é a primeira entrega, não um extra.

Nada no schema deste CRM precisa mudar para o Assessor existir. Estender `MOOPE_KINDS`, copiar `ingestZernioInbound` ou apontar o Assessor para as tabelas do funil não são passos — são os três jeitos de não ter um produto separado.

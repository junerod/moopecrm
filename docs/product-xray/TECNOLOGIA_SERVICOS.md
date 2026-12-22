# Tecnologia e serviços externos

Sem valores de chave. Somente nome, uso, env var e obrigatoriedade.

| Serviço | Uso | Config / path | Env var NAME | Obrigatório? |
|---|---|---|---|---|
| Supabase (Auth + Postgres + Realtime + Storage) | Identidade, RLS, dados, buckets | `lib/supabase/*` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` | obrigatório |
| pgvector | RAG | `ai_chunks.embedding` | (extensão do Postgres) | obrigatório p/ knowledge |
| Upstash Redis (REST) | Rate limit, debounce, idempotência | `lib/auth/rate-limit.ts` | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | obrigatório |
| WAHA Plus | WhatsApp QR / sessão | `lib/channels` | `WAHA_API_BASE_URL`, `WAHA_API_KEY`, `WAHA_WEBHOOK_BASE_URL` | obrigatório p/ canal QR |
| Meta Cloud API | WhatsApp oficial + HSM | adapters Meta | `META_APP_ID`, `META_APP_SECRET`, `META_WABA_ID`, `META_PHONE_NUMBER_ID`, `META_SYSTEM_USER_TOKEN`, `META_WEBHOOK_VERIFY_TOKEN` | opcional |
| Zernio | Canal WhatsApp | adapter | `ZERNIO_ACCOUNT_ID`, `ZERNIO_API_KEY`, `ZERNIO_API_BASE_URL` | opcional |
| Twilio | Canal WhatsApp | adapter | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | opcional |
| Vercel AI Gateway | Roteamento de modelos | `lib/ai/gateway.ts` | `AI_GATEWAY_API_KEY`, `AI_GATEWAY_BASE_URL`, `VERCEL_AI_GATEWAY_URL` | opcional (um dos LLMs) |
| Anthropic | Chat / agente | gateway ou direto | `ANTHROPIC_API_KEY` | opcional |
| OpenRouter | Chat fallback | `OPENROUTER_BASE_URL` | `OPENROUTER_API_KEY` | opcional |
| OpenAI | **Embeddings RAG** (`text-embedding-3-small`) e fallback de chat | `lib/ai/embed.ts` | `OPENAI_API_KEY` | recomendado p/ RAG |
| Sentry | Observabilidade | `beforeSend` sanitizado | `SENTRY_DSN` | opcional |
| Resend | E-mail transacional | | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | opcional |
| Mailserver | E-mail self-host | | `MAILSERVER_URL`, `MAILSERVER_API_KEY` | opcional |
| Google Calendar | Sync de agenda | | `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET` | opcional |
| Nuvemshop | Catálogo / RAG de produto | | `NUVEMSHOP_ENABLED`, `NUVEMSHOP_APP_ID`, `NUVEMSHOP_CLIENT_SECRET` | opcional |
| MOOPE Gestão | Retrato + MCP leitura | `lib/moope/*` | secrets de provisionamento (`MOOPE_PROVISION_SECRET`) | opcional · diferencial |
| MCP | Tools do agente | `lib/mcp/tools/*` | (interno) | nativo |
| Storage `whatsapp-media` | Mídia WA | Supabase Storage | (mesmo projeto) | obrigatório p/ mídia |
| Storage `ai-policy` | PDF/MD de knowledge | Supabase Storage | (mesmo projeto) | p/ upload documental |

Criptografia local (não são SaaS): `CPF_ENCRYPTION_KEY`, `AI_CRED_AES_KEY`, `WAHA_BYO_ENCRYPTION_KEY`, `LGPD_SIGNING_KEY`, `INTERNAL_SECRET`.

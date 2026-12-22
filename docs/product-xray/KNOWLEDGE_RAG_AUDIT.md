# Auditoria RAG / Knowledge

Tela atual: `/app/ai/knowledge/sources`  
Base: `bc6ea663`. Sem segredo. Sem implementação nesta rodada.

## Respostas diretas

| # | Pergunta | Resposta |
|---|---|---|
| 1 | Já existe upload de documento? | **PARCIAL** — API `POST /api/v1/ai/knowledge/sources/upload` (PDF/MD, 20 MB). UI principal é cola de texto. Botão “Upload novo arquivo” mostra “Em breve.” |
| 2 | Já existe parsing? | **PARCIAL** — Markdown + PDF (camada de texto, `pdfjs-dist`). Sem OCR. Sem DOCX/CSV/XLS/HTML/URL. |
| 3 | Já existe armazenamento de arquivo? | **SIM** — bucket privado `ai-policy`, path `{org}/{uuid}.{pdf\|md}`. |
| 4 | Já existe chunking? | **SIM** — `lib/ai/rag/chunker.ts` (1500/200) + chunkers de policy/FAQ/conversa. |
| 5 | Já existe embedding? | **SIM** — ver provider abaixo. |
| 6 | Já existe vector search? | **SIM** — `ai_chunks.embedding vector(1536)` + RPC `retrieve_top_k_chunks`. |
| 7 | Já existe citation? | **SIM** — snippet no Inbox (`CitationsPanel`). Sem deep-link para o documento. |
| 8 | O que está só escondido da UI? | Upload API, cards avançados em `<details>`, opt-in de conversa para RAG, cron de conversas, indexação Nuvemshop, tools MCP de knowledge. |
| 9 | O que realmente não existe? | DOCX, CSV, XLS/XLSX, HTML, scrape de URL, OCR, Google Drive, indexer unificado FAQ+policy+conversa+catálogo, UI de upload. |

## Provider de embeddings

| Item | Valor |
|---|---|
| Wrapper | `lib/ai/embed.ts` |
| Modelo default | `openai/text-embedding-3-small` (`DEFAULT_EMBEDDING_MODEL` em `lib/ai/gateway.ts`) |
| Dimensão | 1536 |
| Caminho 1 | `AI_GATEWAY_API_KEY` (+ `AI_GATEWAY_BASE_URL` / `VERCEL_AI_GATEWAY_URL`) |
| Caminho 2 | `OPENAI_API_KEY` direto no provider OpenAI |
| Gate | `isEmbeddingProviderConfigured()` = gateway **ou** OpenAI |
| Aviso de boot | `lib/env.ts` alerta se `OPENAI_API_KEY` falta — RAG fica sem contexto |

Chat usa outro caminho: `ANTHROPIC_API_KEY` / `OPENROUTER_API_KEY` / gateway. Embedding **não** é Anthropic.

## Pipeline real de hoje

```
texto colado (FAQ / política)
        ↓
POST /api/v1/ai/knowledge/sources  (markdown_blob → ai_faq_items)
        ↓
event_log knowledge_source.updated
        ↓
workers/rag-indexer.ts
        ↓
chunk + embedText()
        ↓
ai_chunks + ai_knowledge_versions + activate_kb_version
        ↓
retrieve_top_k_chunks(organization_id, kb_version_id, embedding, k, threshold)
        ↓
agent turn / copilot / MCP crm_search_knowledge
        ↓
citations no Inbox
```

**Buraco factual:** o upload de PDF valida extração e grava no Storage, mas o indexer lê **só** `ai_faq_items`. PDF sem linhas de FAQ indexa vazio (`skip: no_content_to_index`).

## Formatos

| Formato | Status | Onde |
|---|---|---|
| Markdown / texto FAQ | EXISTE | UI + `lib/ai/rag/ingest/faq.ts` |
| PDF texto | PARCIAL | extractor + upload API; indexer não consome o blob |
| TXT como `.md` | PARCIAL | MIME no upload |
| DOCX / CSV / XLS / XLSX / HTML / URL | NÃO EXISTE | — |
| OCR / PDF escaneado | NÃO EXISTE | `PdfExtractError` |
| Google Drive | NÃO EXISTE | — |

## Tabelas

`ai_knowledge_sources`, `ai_faq_items`, `ai_chunks`, `ai_knowledge_versions`, `knowledge_searches`, `ai_agents.active_kb_version_id`.

**Não é RAG vetorial:** `org_memory_*` (tela Memória) — prefixo injetado, sem `retrieve_top_k_chunks`.

## Isolamento, RBAC, ciclo de vida

- RLS tenant em sources/chunks/FAQ/versões. RPC valida membership.
- Página e mutações: `manager`. MCP search: `agent`.
- Reindex: `POST .../reindex` + debounce 30s. Status/erro na source.
- Delete: archive (`status=archived`), sem limpar blob nem FAQ.
- Dedupe: `content_hash` SHA-256, inconsistente entre ingestores.
- Sem cota de chunks por tenant.

## Escondido da UI

| Capacidade | Onde |
|---|---|
| Upload multipart | `app/api/v1/ai/knowledge/sources/upload/route.ts` |
| Editor/upload no card | toast “em breve” em `KnowledgeSourceCard` |
| `usable_for_rag` | `POST /api/v1/conversations/[id]/usable-for-rag` — zero UI |
| Cron conversas | `GET /api/v1/cron/kb-conversations-batch` |
| Nuvemshop → RAG | `nuvemshop.product_synced` no indexer |
| MCP | `crm_search_knowledge`, `crm_list_knowledge_sources` |

## IA assistida no cadastro manual

O modelo de chat atual **pode** organizar texto colado (título, tópicos, FAQ) via a mesma stack de LLM. **Não existe** botão “Organizar com IA”.

Recomendação: o original continua sendo a fonte indexada. A IA só sugere estrutura. Resumo **não** substitui chunking + embedding. Não criar um segundo KB de síntese.

## Thresholds (inconsistentes)

| Caller | Threshold | Top-K |
|---|---|---|
| Agent turn (default DB) | 0.40 | 5 (`rag_top_k` 1–20) |
| Copilot test | 0.35 | — |
| MCP `crm_search_knowledge` | 0.72 | — |

## Arquivos-chave

`lib/ai/embed.ts`, `lib/ai/rag/chunker.ts`, `lib/ai/rag/ingest/{faq,policy,conversations}.ts`, `lib/ai/rag/extractors/{pdf,markdown}.ts`, `workers/rag-indexer.ts`, `lib/agent-engine/agent/search-knowledge.ts`, `lib/ai/copiloto/recuperar.ts`, `app/api/v1/ai/knowledge/**`.

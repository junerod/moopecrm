/**
 * RAG indexer worker — consumes domain events and indexes content into
 * `ai_chunks` + `ai_knowledge_versions` for semantic retrieval.
 *
 * Events handled:
 *   - nuvemshop.product_synced  → fetches product, embeds chunks, activates version
 *   - knowledge_source.updated  → stub (full reindex deferred to S-06.05..07)
 *
 * Service-role caveat (CLAUDE.md §multi-tenancy): every query filters
 * `organization_id` from the trusted event row, never from user input.
 */

import { isEmbeddingProviderConfigured } from "@/lib/ai/gateway";
import { embedText } from "@/lib/ai/embed";
import { acquireDebounce } from "@/lib/ai/rag/debounce";
import { chunkText, computeContentHash } from "@/lib/ai/rag/chunker";
import { ingestPolicyFile, pedacosDePolitica, type ExtensaoDePolitica } from "@/lib/ai/rag/ingest/policy";
import { estimateTokens } from "@/lib/ai/runtime/history";
import { formatProductForRag, type NuvemshopProduct } from "@/lib/ai/rag/format-product";
import {
  createKnowledgeVersion,
  markVersionReady,
  markVersionFailed,
  activateVersion,
} from "@/lib/ai/rag/version";
import type { EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";
import { loadActiveProviderKey } from "@/lib/ai/credentials";
import { createAdminClient } from "@/lib/supabase/admin";
import { NuvemshopApiClient } from "@/lib/nuvemshop/api-client";

const DEBOUNCE_TTL_SEC = 30;
const LAG_WARN_MS = 5 * 60 * 1000; // 5 minutes

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SkipResult = { type: "skip"; reason: string };
type ErrorResult = { type: "error"; detail: string };
type OkResult = { type: "ok"; versionId: string; chunkCount: number };
type ProcessResult = SkipResult | ErrorResult | OkResult;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function skip(reason: string): SkipResult {
  return { type: "skip", reason };
}

/**
 * Loads the default active agent for the org.
 * Returns null when no agent is configured.
 */
/**
 * O conhecimento da empresa mora no agente padrão, que nasce inativo de
 * propósito. O indexador antigo só olhava agente ativo — o evento terminava
 * em segundos, o card ficava "Indexando" por dias e nenhum trecho era gravado.
 */
async function agenteDoConhecimento(
  organizationId: string,
  payload: Record<string, unknown>,
): Promise<{ id: string; active_kb_version_id: string | null } | null> {
  const admin = createAdminClient();
  const sourceId =
    typeof payload.knowledge_source_id === "string" ? payload.knowledge_source_id : null;
  let agentId = typeof payload.agent_id === "string" ? payload.agent_id : null;
  if (!agentId && sourceId) {
    const { data } = await admin
      .from("ai_knowledge_sources")
      .select("agent_id")
      .eq("id", sourceId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    agentId = (data as { agent_id?: string } | null)?.agent_id ?? null;
  }
  if (agentId) {
    const { data } = await admin
      .from("ai_agents")
      .select("id, active_kb_version_id")
      .eq("id", agentId)
      .eq("organization_id", organizationId)
      .is("archived_at", null)
      .maybeSingle();
    if (data) {
      const row = data as { id: string; active_kb_version_id: string | null };
      return { id: row.id, active_kb_version_id: row.active_kb_version_id ?? null };
    }
  }
  return resolveAgent(organizationId);
}

const FRASE_SEM_CHAVE =
  "Falta a chave de inteligência desta empresa. Sem ela o texto não entra na busca.";
const FRASE_CHAVE_RECUSADA =
  "A chave de inteligência desta empresa foi recusada. Confira a chave em Integrações.";
const FRASE_SEM_CREDITO =
  "A chave de inteligência desta empresa está sem crédito. A indexação para até recarregar.";
const FRASE_SEM_TEXTO = "Não há texto para indexar.";
const FRASE_PAROU = "A indexação parou no meio. Toque em reprocessar.";

function fraseDeFalhaDefinitiva(detail: string): string | null {
  const t = detail.toLowerCase();
  if (t.includes("incorrect api key") || t.includes("invalid api key") || t.includes("invalid_api_key")) {
    return FRASE_CHAVE_RECUSADA;
  }
  if (t.includes("no credits") || t.includes("insufficient_quota") || t.includes("billing")) {
    return FRASE_SEM_CREDITO;
  }
  return null;
}

async function marcarPendentesDoAgente(
  organizationId: string,
  agentId: string,
  frase: string,
): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("ai_knowledge_sources")
    .update({
      last_index_status: "failed",
      last_index_error: frase,
      last_indexed_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("agent_id", agentId)
    .eq("status", "ready")
    .eq("is_active", true)
    .or("last_index_status.is.null,last_index_status.eq.partial,last_index_status.eq.failed");
}

async function marcarFonte(
  organizationId: string,
  sourceId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("ai_knowledge_sources")
    .update(patch)
    .eq("id", sourceId)
    .eq("organization_id", organizationId);
}

async function anotarProgresso(
  organizationId: string,
  sourceId: string,
  done: number,
  total: number,
): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("ai_knowledge_sources")
    .select("source_metadata")
    .eq("id", sourceId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  const meta =
    data && typeof (data as { source_metadata?: unknown }).source_metadata === "object"
      ? ((data as { source_metadata: Record<string, unknown> }).source_metadata ?? {})
      : {};
  await marcarFonte(organizationId, sourceId, {
    last_index_status: "partial",
    last_index_error: null,
    updated_at: new Date().toISOString(),
    source_metadata: {
      ...meta,
      processing: { done, total, phase: "indexando" },
    },
  });
}

async function resolveAgent(
  organizationId: string,
): Promise<{ id: string; active_kb_version_id: string | null } | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("ai_agents")
    .select("id, organization_id, active_kb_version_id, is_active, is_default")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!data) return null;
  return {
    id: (data as { id: string }).id,
    active_kb_version_id:
      (data as { active_kb_version_id: string | null }).active_kb_version_id ?? null,
  };
}

/**
 * Loads the decrypted Nuvemshop access token + store ID for the org.
 * Returns null when the integration is not connected.
 */
async function resolveNuvemshopCredentials(
  organizationId: string,
): Promise<{ accessToken: string; storeId: string } | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("tenant_integrations")
    .select("id, organization_id, provider, store_metadata, oauth_access_token_encrypted")
    .eq("organization_id", organizationId)
    .eq("provider", "nuvemshop")
    .eq("status", "active")
    .maybeSingle();

  if (error || !data) return null;

  // store_metadata carries the storeId as { store_id: string } or { id: number }
  const meta = (data as { store_metadata: Record<string, unknown> | null }).store_metadata ?? {};
  const storeId = String(
    meta["store_id"] ?? meta["id"] ?? "",
  );
  if (!storeId) return null;

  // Decrypt the access token via Postgres helper fn_decrypt_oauth.
  // We use RPC to avoid shipping plaintext bytes through the app layer.
  const { data: decrypted, error: decErr } = await admin.rpc(
    "fn_decrypt_oauth" as never,
    {
      p_organization_id: organizationId,
      p_integration_id: (data as { id: string }).id,
    } as never,
  );

  if (decErr || !decrypted) return null;

  const accessToken = String(decrypted);
  if (!accessToken) return null;

  return { accessToken, storeId };
}

/**
 * Fetches a single product from Nuvemshop REST API.
 * Returns null when credentials are unavailable or product not found.
 */
async function fetchNuvemshopProduct(
  organizationId: string,
  productId: string,
): Promise<NuvemshopProduct | null> {
  const creds = await resolveNuvemshopCredentials(organizationId);
  if (!creds) {
    // Wave 4 stub — full Nuvemshop credential resolution implemented in S-06.x
    // Concern: fn_decrypt_oauth RPC may not exist; if so, this returns null gracefully.
    console.warn(
      "[rag-indexer] nuvemshop credentials unavailable for org",
      organizationId,
      "— skipping product fetch (stub path)",
    );
    return null;
  }

  const client = new NuvemshopApiClient({
    storeId: creds.storeId,
    accessToken: creds.accessToken,
  });

  try {
    const product = await client.get<NuvemshopProduct>(`/products/${productId}`);
    return product ?? null;
  } catch (err) {
    console.warn(
      "[rag-indexer] fetchNuvemshopProduct failed",
      productId,
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

async function handleProductSynced(
  row: EventRow,
  agentId: string,
  apiKey?: string,
): Promise<ProcessResult> {
  const productId = String(row.payload["product_id"] ?? "");
  if (!productId) {
    return skip("missing_product_id_in_payload");
  }

  const product = await fetchNuvemshopProduct(row.organization_id, productId);
  if (!product) {
    return skip("product_fetch_failed_or_stub");
  }

  const text = formatProductForRag(product);
  const chunks = chunkText(text);

  if (chunks.length === 0) {
    return skip("no_chunks_generated");
  }

  // Create a new version in 'building' status.
  const { versionId, versionNumber } = await createKnowledgeVersion({
    agentId,
    organizationId: row.organization_id,
    sourceType: "nuvemshop_product",
  });

  console.warn(
    `[rag-indexer] created version ${versionNumber} (${versionId}) for org ${row.organization_id}`,
  );

  // Embed and upsert each chunk.
  const admin = createAdminClient();
  let successCount = 0;

  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i] ?? "";
    if (!content) continue;
    const contentHash = computeContentHash(content);

    let embedding: number[];
    try {
      const result = await embedText(content, { organizationId: row.organization_id, apiKey });
      embedding = result.embedding;
    } catch (err) {
      // If embedding fails mid-way, abort and fail the version.
      const detail = err instanceof Error ? err.message : String(err);
      return { type: "error", detail: `embed_failed at chunk ${i}: ${detail}` };
    }

    // Upsert chunk — conflict on (organization_id, kb_version_id, content_hash) → do nothing
    const { error: upsertErr } = await admin
      .from("ai_chunks")
      .upsert(
        {
          organization_id: row.organization_id,
          kb_version_id: versionId,
          knowledge_source_id: null, // product-level indexing; source link deferred to S-06.05
          position: i,
          content,
          content_hash: contentHash,
          // NOT NULL no banco. Nenhum dos dois caminhos preenchia, e todo
          // insert morria com "null value in column token_count".
          token_count: estimateTokens(content),
          embedding: embedding as unknown as string,
          metadata: {
            source_type: "nuvemshop_product",
            product_id: productId,
          },
        },
        {
          // A constraint que existe no banco e ai_chunks_position_unique
          // (knowledge_source_id, kb_version_id, position). O alvo antigo
          // (organization_id, kb_version_id, content_hash) nao existe, e o
          // Postgres respondia "there is no unique or exclusion constraint
          // matching the ON CONFLICT specification" — TODO chunk falhava ao
          // gravar. Como cada reindexacao cria uma versao nova, na pratica
          // nunca ha conflito; o alvo certo e o que faz o insert passar.
          onConflict: "knowledge_source_id,kb_version_id,position",
          ignoreDuplicates: true,
        },
      );

    if (upsertErr) {
      // Log but don't fail the whole version for a single chunk upsert error.
      console.warn(
        `[rag-indexer] chunk upsert error at position ${i}:`,
        upsertErr.message,
      );
    } else {
      successCount++;
    }
  }

  // NUNCA ativar versão vazia. Se todos os chunks falharem, marcar 'ready' com
  // zero e ativar troca uma base que funcionava por uma base VAZIA — o agente
  // perde o RAG em silêncio, que é pior que a indexação ter falhado. Falhando
  // aqui, a versão anterior continua ativa.
  if (successCount === 0) {
    await markVersionFailed(versionId, row.organization_id, "nenhum chunk gravado");
    return { type: "error", detail: "no_chunks_written" };
  }

  await markVersionReady(versionId, row.organization_id, successCount);
  await activateVersion({
    agentId,
    versionId,
    organizationId: row.organization_id,
  });

  return { type: "ok", versionId, chunkCount: successCount };
}


/**
 * Reindexa a base de conhecimento do tenant (FAQ, política) — S-06.05/06/07.
 *
 * Decisão de arquitetura: **reconstrói UMA versão com TODAS as fontes**, em vez
 * de uma versão por fonte. A busca (`retrieve_top_k_chunks`) recebe um único
 * `kb_version_id`, e o agente aponta para uma única versão ativa
 * (`ai_agents.active_kb_version_id`). Se cada fonte criasse a própria versão,
 * ativar o FAQ desativaria o catálogo e vice-versa — o RAG degradaria em
 * silêncio, que é pior que não ter.
 *
 * Custo: re-embeddar tudo a cada mudança. Para a base de um tenant (dezenas de
 * itens) são centavos, e a alternativa incremental exigiria diferenciar chunk a
 * chunk. Caminho de evolução, quando a base crescer: reaproveitar os chunks
 * cujo `content_hash` não mudou da versão anterior.
 *
 * A versão só é ATIVADA depois de todos os chunks entrarem: se algo falhar no
 * meio, a versão anterior continua valendo e o agente segue respondendo com a
 * base antiga em vez de ficar sem base nenhuma.
 */
const TIPOS_QUE_COPIAM = new Set([
  "conversation",
  "conversations",
  "catalog",
  "nuvemshop_catalog",
]);

type FontePronta = {
  id: string;
  source_type: string;
  name: string;
  source_metadata: Record<string, unknown> | null;
};

type Pedaco = {
  content: string;
  sourceId: string;
  sourceType: string;
  filename?: string;
  page?: number;
  section?: string;
  embedding?: number[];
  contentHash?: string;
  tokenCount?: number;
  contentKind?: "original" | "ai_derived";
  derivedFrom?: string;
  generatedByAi?: boolean;
};

function extensaoDoBlob(path: string, mime?: string): ExtensaoDePolitica | null {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "pdf" || ext === "docx" || ext === "md" || ext === "txt") return ext;
  if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp") {
    return ext === "jpeg" ? "jpg" : ext;
  }
  if (mime === "application/pdf") return "pdf";
  if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return "docx";
  }
  if (mime === "text/plain") return "txt";
  if (mime === "text/markdown" || mime === "text/x-markdown") return "md";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (mime === "image/webp") return "webp";
  return null;
}

async function pedacosDoDocumento(
  organizationId: string,
  agentId: string,
  fonte: FontePronta,
  forcarDownload: boolean,
): Promise<Pedaco[]> {
  const meta = fonte.source_metadata ?? {};
  const filename = typeof meta.filename === "string" ? meta.filename : fonte.name;
  const blobPath =
    typeof meta.storage_key === "string" && meta.storage_key.length > 0
      ? meta.storage_key
      : typeof meta.blob_path === "string"
        ? meta.blob_path
        : "";
  const pages = Array.isArray(meta.pages)
    ? (meta.pages as Array<{ pagina?: number; secao?: string; texto?: string }>)
        .filter((p) => typeof p.texto === "string")
        .map((p) => ({
          pagina: typeof p.pagina === "number" ? p.pagina : undefined,
          secao: typeof p.secao === "string" ? p.secao : undefined,
          texto: p.texto as string,
        }))
    : undefined;
  const extracted =
    typeof meta.extracted_text === "string" ? meta.extracted_text : "";

  if (!forcarDownload && (pages?.length || extracted)) {
    const originais = pedacosDePolitica(extracted, pages).map((p) => ({
      content: p.content,
      sourceId: fonte.id,
      sourceType: fonte.source_type,
      filename,
      page: p.page,
      section: p.section,
      contentKind: "original" as const,
      generatedByAi: false,
    }));
    const derivados = derivadosDaMeta(fonte.id, fonte.source_type, filename, meta);
    return [...originais, ...derivados];
  }

  if (!blobPath.startsWith(`${organizationId}/`)) return [];
  const ext = extensaoDoBlob(blobPath, typeof meta.mime_type === "string" ? meta.mime_type : undefined);
  if (!ext) return [];

  const r = await ingestPolicyFile({
    organizationId,
    agentId,
    knowledgeSourceId: fonte.id,
    blobPath,
    ext,
    storageProvider: typeof meta.storage_provider === "string" ? meta.storage_provider : undefined,
    storageKey: blobPath,
  });
  const originais = r.chunks.map((p) => ({
    content: p.content,
    sourceId: fonte.id,
    sourceType: fonte.source_type,
    filename,
    page: p.page,
    section: p.section,
    contentKind: "original" as const,
    generatedByAi: false,
  }));
  const derivados = derivadosDaMeta(fonte.id, fonte.source_type, filename, {
    ...meta,
    derived_chunks: Array.isArray(meta.derived_chunks) ? meta.derived_chunks : undefined,
  });
  return [...originais, ...derivados];
}

function derivadosDaMeta(
  sourceId: string,
  sourceType: string,
  filename: string,
  meta: Record<string, unknown>,
): Pedaco[] {
  const raw = Array.isArray(meta.derived_chunks) ? meta.derived_chunks : [];
  const out: Pedaco[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    if (typeof o.content !== "string" || o.content.trim().length === 0) continue;
    out.push({
      content: o.content,
      sourceId,
      sourceType,
      filename,
      page: typeof o.page === "number" ? o.page : undefined,
      contentKind: "ai_derived",
      derivedFrom: typeof o.derived_from === "string" ? o.derived_from : "structured",
      generatedByAi: true,
    });
  }
  return out;
}

async function copiarChunksDeVersaoAnterior(
  organizationId: string,
  kbVersionId: string,
  sourceIds: string[],
): Promise<Pedaco[]> {
  if (sourceIds.length === 0) return [];
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("ai_chunks")
    .select(
      "knowledge_source_id, content, content_hash, token_count, embedding, metadata",
    )
    .eq("organization_id", organizationId)
    .eq("kb_version_id", kbVersionId)
    .in("knowledge_source_id", sourceIds);
  if (error) {
    logger.warn("rag.copy_forward_failed", {
      org_id: organizationId,
      erro: error.message,
    });
    return [];
  }
  return ((data ?? []) as Array<{
    knowledge_source_id: string;
    content: string;
    content_hash: string;
    token_count: number | null;
    embedding: unknown;
    metadata: Record<string, unknown> | null;
  }>).map((c) => ({
    content: c.content,
    sourceId: c.knowledge_source_id,
    sourceType: String(c.metadata?.source_type ?? "conversations"),
    filename: typeof c.metadata?.filename === "string" ? c.metadata.filename : undefined,
    page: typeof c.metadata?.page === "number" ? c.metadata.page : undefined,
    embedding: Array.isArray(c.embedding) ? (c.embedding as number[]) : undefined,
    contentHash: c.content_hash,
    tokenCount: c.token_count ?? undefined,
  }));
}

async function handleKnowledgeSourceUpdated(
  row: EventRow,
  agentId: string,
  kbVersionAnterior: string | null,
  apiKey?: string,
): Promise<ProcessResult> {
  const admin = createAdminClient();
  const forcarDownload = row.payload["triggered_by"] === "manual_reindex";

  const { data: sourceRows, error: srcErr } = await admin
    .from("ai_knowledge_sources")
    .select("id, source_type, name, source_metadata")
    .eq("organization_id", row.organization_id)
    .eq("agent_id", agentId)
    .eq("status", "ready")
    .eq("is_active", true);
  if (srcErr) return { type: "error", detail: `sources_query_failed: ${srcErr.message}` };

  const sources = (sourceRows ?? []) as FontePronta[];
  if (sources.length === 0) {
    const sourceId = typeof row.payload.knowledge_source_id === "string" ? row.payload.knowledge_source_id : "";
    if (sourceId) {
      await marcarFonte(row.organization_id, sourceId, {
        last_index_status: "failed",
        last_index_error: FRASE_SEM_TEXTO,
        last_indexed_at: new Date().toISOString(),
      });
    }
    logger.info("rag.skip", { org_id: row.organization_id, motivo: "no_sources" });
    return skip("no_sources");
  }

  const { data: itemRows, error: itemErr } = await admin
    .from("ai_faq_items")
    .select("knowledge_source_id, question, answer, position")
    .eq("organization_id", row.organization_id)
    .in("knowledge_source_id", sources.map((s) => s.id))
    .order("position", { ascending: true });
  if (itemErr) return { type: "error", detail: `items_query_failed: ${itemErr.message}` };

  const items = (itemRows ?? []) as {
    knowledge_source_id: string;
    question: string;
    answer: string;
  }[];

  // Um chunk por par pergunta/resposta: a unidade de recuperação é a resposta
  // inteira. `chunkText` só entra quando a resposta é longa demais para um
  // chunk — assim uma FAQ curta nunca é picada no meio.
  const porFonte = new Map(sources.map((s) => [s.id, s]));
  const pedacos: Pedaco[] = [];
  for (const it of items) {
    const fonte = porFonte.get(it.knowledge_source_id);
    if (!fonte) continue;
    const texto = `Pergunta: ${it.question}\nResposta: ${it.answer}`;
    for (const c of chunkText(texto)) {
      pedacos.push({
        content: c,
        sourceId: fonte.id,
        sourceType: fonte.source_type,
        filename: fonte.name,
      });
    }
  }

  for (const fonte of sources.filter((s) => s.source_type === "policy")) {
    try {
      const t0 = Date.now();
      const docs = await pedacosDoDocumento(
        row.organization_id,
        agentId,
        fonte,
        forcarDownload,
      );
      pedacos.push(...docs);
      logger.info("rag.policy_chunks", {
        source_id: fonte.id,
        org_id: row.organization_id,
        tipo: "policy",
        chunks: docs.length,
        extract_ms: Date.now() - t0,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      logger.warn("rag.policy_extract_failed", {
        source_id: fonte.id,
        org_id: row.organization_id,
        erro: detail.slice(0, 240),
      });
      await admin
        .from("ai_knowledge_sources")
        .update({
          last_index_status: "failed",
          last_index_error: "Não foi possível indexar este documento.",
          last_indexed_at: new Date().toISOString(),
        })
        .eq("id", fonte.id)
        .eq("organization_id", row.organization_id);
    }
  }

  const idsParaCopiar = sources.filter((s) => TIPOS_QUE_COPIAM.has(s.source_type)).map((s) => s.id);
  const copiados =
    kbVersionAnterior && idsParaCopiar.length > 0
      ? await copiarChunksDeVersaoAnterior(
          row.organization_id,
          kbVersionAnterior,
          idsParaCopiar,
        )
      : [];
  pedacos.push(...copiados);

  if (pedacos.length === 0) {
    for (const s of sources) {
      await marcarFonte(row.organization_id, s.id, {
        last_index_status: "failed",
        last_index_error: FRASE_SEM_TEXTO,
        last_indexed_at: new Date().toISOString(),
      });
    }
    logger.info("rag.skip", { org_id: row.organization_id, motivo: "no_content_to_index" });
    return skip("no_content_to_index");
  }

  const { versionId, versionNumber } = await createKnowledgeVersion({
    agentId,
    organizationId: row.organization_id,
    sourceType: "knowledge_source",
  });
  logger.info("rag.rebuild_start", {
    org_id: row.organization_id,
    source_id: String(row.payload["knowledge_source_id"] ?? ""),
    version: versionNumber,
    fontes: sources.length,
    chunks: pedacos.length,
  });

  let gravados = 0;
  const gravadosPorFonte = new Map<string, number>();
  const totalPorFonte = new Map<string, number>();
  for (const p of pedacos) totalPorFonte.set(p.sourceId, (totalPorFonte.get(p.sourceId) ?? 0) + 1);
  const tEmbed = Date.now();
  for (let i = 0; i < pedacos.length; i++) {
    const p = pedacos[i]!;
    const contentHash = p.contentHash ?? computeContentHash(p.content);
    let embedding: number[];
    try {
      if (p.embedding && p.embedding.length > 0) {
        embedding = p.embedding;
      } else {
        const r = await embedText(p.content, { organizationId: row.organization_id, apiKey });
        embedding = r.embedding;
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      await markVersionFailed(versionId, row.organization_id, `embed_failed@${i}`);
      const definitiva = fraseDeFalhaDefinitiva(detail);
      const frase = definitiva ?? FRASE_PAROU;
      await marcarPendentesDoAgente(row.organization_id, agentId, frase);
      logger.warn("rag.embed_failed", {
        org_id: row.organization_id,
        chunk: i,
        definitivo: Boolean(definitiva),
      });
      return {
        type: "error",
        detail: definitiva ? `embed_rejected: ${frase}` : `embed_failed at chunk ${i}`,
      };
    }
    const { error: upErr } = await admin.from("ai_chunks").upsert(
      {
        organization_id: row.organization_id,
        kb_version_id: versionId,
        knowledge_source_id: p.sourceId,
        position: i,
        content: p.content,
        content_hash: contentHash,
        token_count: p.tokenCount ?? estimateTokens(p.content),
        embedding: embedding as unknown as string,
        metadata: {
          source_type: p.sourceType,
          content_kind: p.contentKind ?? "original",
          generated_by_ai: p.generatedByAi === true,
          ...(p.derivedFrom ? { derived_from: p.derivedFrom } : {}),
          ...(p.filename ? { filename: p.filename } : {}),
          ...(typeof p.page === "number" ? { page: p.page } : {}),
          ...(p.section ? { section: p.section } : {}),
        },
      },
      // Ver comentario no caminho de produto: esta e a constraint que existe.
      { onConflict: "knowledge_source_id,kb_version_id,position", ignoreDuplicates: true },
    );
    if (upErr) {
      console.warn(`[rag-indexer] chunk upsert error at ${i}:`, upErr.message);
    } else {
      gravados++;
      gravadosPorFonte.set(p.sourceId, (gravadosPorFonte.get(p.sourceId) ?? 0) + 1);
      const feitos = gravadosPorFonte.get(p.sourceId) ?? 0;
      const total = totalPorFonte.get(p.sourceId) ?? feitos;
      if (feitos === 1 || feitos === total || feitos % 5 === 0) {
        await anotarProgresso(row.organization_id, p.sourceId, feitos, total);
      }
    }
  }

  // NUNCA ativar versão vazia. Se todos os chunks falharem, marcar 'ready' com
  // zero e ativar troca uma base que funcionava por uma base VAZIA — o agente
  // perde o RAG em silêncio, que é pior que a indexação ter falhado. Falhando
  // aqui, a versão anterior continua ativa.
  if (gravados === 0) {
    await markVersionFailed(versionId, row.organization_id, "nenhum chunk gravado");
    for (const s of sources) {
      await marcarFonte(row.organization_id, s.id, {
        last_index_status: "failed",
        last_index_error: FRASE_PAROU,
        last_indexed_at: new Date().toISOString(),
      });
    }
    return { type: "error", detail: "no_chunks_written" };
  }

  await markVersionReady(versionId, row.organization_id, gravados);
  await activateVersion({ agentId, versionId, organizationId: row.organization_id });
  logger.info("rag.rebuild_ok", {
    org_id: row.organization_id,
    version: versionNumber,
    chunks: gravados,
    embed_ms: Date.now() - tEmbed,
  });

  // Estado por fonte: a tela mostra "Chunks indexados" e a última indexação.
  const agora = new Date().toISOString();
  for (const s of sources) {
    // O que REALMENTE entrou, nao o que eu pretendia gravar: contar o planejado
    // fazia a tela anunciar "4 chunks indexados" com zero chunks no banco.
    const doFonte = gravadosPorFonte.get(s.id) ?? 0;
    await admin
      .from("ai_knowledge_sources")
      .update({
        last_index_status: doFonte > 0 ? "success" : "failed",
        last_index_error: doFonte > 0 ? null : FRASE_SEM_TEXTO,
        last_indexed_at: agora,
        chunks_count: doFonte,
      })
      .eq("id", s.id)
      .eq("organization_id", row.organization_id);
  }

  return { type: "ok", versionId, chunkCount: gravados };
}

// ---------------------------------------------------------------------------
// Main processor — exported for handler adapter + unit tests
// ---------------------------------------------------------------------------

export async function processRagIndexer(row: EventRow): Promise<HandlerResult> {
  const consumerKey = "rag-indexer.v1";

  // Lag monitor (IA-11)
  const lagMs = Date.now() - new Date(row.payload["created_at"] as string ?? row.id).getTime();
  if (lagMs > LAG_WARN_MS) {
    console.warn(
      `[rag-indexer] lag exceeded 5min: ${Math.round(lagMs / 1000)}s for event ${row.id} (${row.event_type})`,
    );
  }

  // A instalação guarda a chave OpenAI na organização, não no ambiente.
  // Sem este fallback o evento era "done" com zero trechos e a tela ficava
  // em Indexando para sempre.
  const apiKey = isEmbeddingProviderConfigured()
    ? undefined
    : (await loadActiveProviderKey(row.organization_id, "openai")) ?? undefined;

  // O acervo da empresa pode estar num agente inativo. O evento diz qual.
  let agentId: string;
  let kbAtiva: string | null = null;
  try {
    const agent =
      row.event_type === "knowledge_source.updated"
        ? await agenteDoConhecimento(row.organization_id, row.payload)
        : await resolveAgent(row.organization_id);
    if (!agent) {
      const sourceId = typeof row.payload.knowledge_source_id === "string" ? row.payload.knowledge_source_id : "";
      if (sourceId) {
        await marcarFonte(row.organization_id, sourceId, {
          last_index_status: "failed",
          last_index_error: FRASE_SEM_TEXTO,
          last_indexed_at: new Date().toISOString(),
        });
      }
      logger.warn("rag.skip", { org_id: row.organization_id, motivo: "agent_missing" });
      return { consumer_key: consumerKey, status: "skipped", detail: "agent_inactive_or_missing" };
    }
    agentId = agent.id;
    kbAtiva = agent.active_kb_version_id;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[rag-indexer] resolveAgent failed:", detail);
    return { consumer_key: consumerKey, status: "error", detail };
  }

  if (!isEmbeddingProviderConfigured() && !apiKey) {
    await marcarPendentesDoAgente(row.organization_id, agentId, FRASE_SEM_CHAVE);
    logger.warn("rag.skip", { org_id: row.organization_id, motivo: "openai_key_missing" });
    return { consumer_key: consumerKey, status: "skipped", detail: "openai_key_missing" };
  }

  // Debounce coalesces bursts (vários FAQ salvos juntos). Arquivar ou
  // reprocessar à mão NÃO pode ser pulado — senão o chunk do PDF excluído
  // continua recuperável até o TTL acabar.
  const forcado =
    row.payload["triggered_by"] === "manual_reindex" ||
    row.payload["triggered_by"] === "source_archived";
  if (!forcado) {
    const debounceKey = `rag:debounce:${row.organization_id}:${agentId}:${row.event_type}`;
    const acquired = await acquireDebounce(debounceKey, DEBOUNCE_TTL_SEC);
    if (!acquired) {
      return { consumer_key: consumerKey, status: "skipped", detail: "debounced" };
    }
  }

  let versionId: string | undefined;

  try {
    let result: ProcessResult;

    switch (row.event_type) {
      case "nuvemshop.product_synced":
        result = await handleProductSynced(row, agentId, apiKey);
        break;

      case "knowledge_source.updated":
        result = await handleKnowledgeSourceUpdated(row, agentId, kbAtiva, apiKey);
        break;

      default:
        return { consumer_key: consumerKey, status: "skipped", detail: `unhandled_event:${row.event_type}` };
    }

    if (result.type === "skip") {
      return { consumer_key: consumerKey, status: "skipped", detail: result.reason };
    }

    if (result.type === "error") {
      if (result.detail.startsWith("embed_rejected:")) {
        return { consumer_key: consumerKey, status: "skipped", detail: "embed_rejected" };
      }
      if (versionId) {
        await markVersionFailed(versionId, row.organization_id, result.detail).catch(() => {
          // best-effort
        });
      }
      return { consumer_key: consumerKey, status: "error", detail: result.detail };
    }

    // type === "ok"
    versionId = result.versionId;
    return {
      consumer_key: consumerKey,
      status: "ok",
      detail: `version=${result.versionId} chunks=${result.chunkCount}`,
    };
  } catch (err) {
    // Global catch — worker must NOT throw.
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[rag-indexer] unhandled error:", detail);

    if (versionId) {
      await markVersionFailed(versionId, row.organization_id, detail).catch(() => {
        // best-effort
      });
    }

    return { consumer_key: consumerKey, status: "error", detail };
  }
}

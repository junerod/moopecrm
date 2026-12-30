/**
 * Tipos compartilhados do MCP server interno (Spec 11).
 *
 * Cada tool MCP é uma `McpToolDefinition` que declara name + description +
 * inputSchema (Zod) + handler. Handlers recebem `McpContext` resolvido pelo
 * server core (org, role, actor, supabase admin client).
 */
import type { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Actor } from "@/lib/api/handlers/types";
import type { Role } from "@/lib/auth/types";

export interface McpContext {
  organizationId: string;
  role: Role;
  actor: Actor;
  apiTokenId: string;
  /**
   * Sessão de uma pessoa logada (a tela de Análise). O audit grava este
   * usuário e NÃO manda `apiTokenId` para a FK de token — esse id, aqui, não
   * é um `api_tokens`. Ausente = chamada de fora, pelo bearer.
   */
  sessionUserId?: string;
  /**
   * Dono da chave (`api_tokens.created_by`). O bearer sozinho não diz o e-mail;
   * o cruzamento comercial precisa da pessoa que criou a chave.
   */
  createdByUserId?: string;
  /** E-mail já resolvido da sessão, quando a Análise chama no processo. */
  actorEmail?: string;
  requestId: string;
  /** Service-role admin client. Tools devem filtrar `organization_id` em toda query. */
  supabase: SupabaseClient;
}

export type McpToolCategory = "read" | "write" | "handoff";

export interface McpToolDefinition<TInput extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  description: string;
  inputSchema: TInput;
  category: McpToolCategory;
  /** Role mínima para invocar. Read default agent; Write default manager. */
  requiresRole: Role;
  /**
   * Scope obrigatório no `api_tokens.scopes` (ex: `mcp:read`, `mcp:write`).
   * Ausência → -32002 forbidden.
   */
  requiresScope: "mcp:read" | "mcp:write";
  handler: (
    input: z.infer<z.ZodObject<TInput>>,
    ctx: McpContext,
  ) => Promise<unknown>;
}

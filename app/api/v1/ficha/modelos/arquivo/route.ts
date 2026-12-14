/**
 * Modelo de proposta vindo de um Word com chaves {{ }}.
 * O arquivo fica no R2. O texto extraído serve para a equipe ver as chaves.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { chaveDoCrm, guardarNoRepositorio } from "@/lib/arquivos/repositorio";
import { arquivoAceito } from "@/lib/crm/arquivo-da-ficha";
import { textoDoDocx } from "@/lib/crm/docx-chaves";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("invalid_request", "Envie o Word no formulário.", 400, { requestId });
  }
  const arquivo = form.get("arquivo");
  const nome = String(form.get("nome") ?? "").trim();
  if (!(arquivo instanceof File) || !nome) {
    return fail("invalid_request", "Dê um nome e escolha o arquivo .docx.", 400, { requestId });
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const aceito = arquivoAceito(arquivo.name, bytes);
  if (!aceito.ok || aceito.ext !== "docx") {
    return fail("invalid_request", "O modelo precisa ser um Word .docx.", 400, { requestId });
  }
  const id = randomUUID();
  const key = chaveDoCrm(authz.org.orgId, `modelos/${id}`, "modelo.docx");
  const subiu = await guardarNoRepositorio({
    organizationId: authz.org.orgId,
    key,
    body: bytes,
    contentType: aceito.mime,
  });
  if (!subiu.ok) {
    return fail("internal_error", "O repositório de arquivos não está configurado.", 503, {
      requestId,
    });
  }
  const corpo = (await textoDoDocx(bytes)).slice(0, 8000);
  const db = createAdminClient();
  const { data, error } = await db
    .from("proposal_templates")
    .insert({
      id,
      organization_id: authz.org.orgId,
      nome: nome.slice(0, 140),
      corpo,
      origem: "docx",
      escopo: "geral",
      arquivo_key: key,
    })
    .select("id, nome, corpo, origem, escopo")
    .maybeSingle();
  if (error || !data) {
    return fail("internal_error", "O Word subiu, mas o modelo não foi registrado.", 500, { requestId });
  }
  await audit({
    action: "ficha.modelo_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "proposal_template",
    resourceId: id,
    requestId,
  });
  return ok({ item: { ...data, tem_arquivo: true } }, { status: 201, requestId });
}

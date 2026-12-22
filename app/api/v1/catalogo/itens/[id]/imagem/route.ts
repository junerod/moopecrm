/**
 * Foto privada do item. O navegador pede esta rota; o arquivo não fica público.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { guardarNoRepositorio, lerDoRepositorio, repositorioConfigurado } from "@/lib/arquivos/repositorio";
import { BUCKET_DO_CATALOGO, caminhoDaFoto, farejarFoto } from "@/lib/catalogo/imagem";
import { lerModulo } from "@/lib/catalogo/store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function itemDaEmpresa(organizationId: string, itemId: string) {
  const db = createAdminClient();
  const { data, error } = await db
    .from("catalog_items")
    .select("id, image_path")
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .maybeSingle();
  if (error || !data) return null;
  return data as { id: string; image_path: string | null };
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("viewer", { requestId, resource: "catalogo", modulo: "catalogo", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const item = await itemDaEmpresa(authz.org.orgId, id);
  if (!item?.image_path) return fail("not_found", "Este item não tem foto.", 404, { requestId });
  if (repositorioConfigurado()) {
    const doR2 = await lerDoRepositorio(authz.org.orgId, item.image_path);
    if (doR2.ok) {
      const fotoR2 = farejarFoto(doR2.bytes);
      return new Response(Buffer.from(doR2.bytes), {
        status: 200,
        headers: {
          "content-type": fotoR2?.mime ?? "application/octet-stream",
          "cache-control": "private, max-age=60",
          "x-request-id": requestId,
        },
      });
    }
  }
  const baixou = await createAdminClient().storage.from(BUCKET_DO_CATALOGO).download(item.image_path);
  if (baixou.error || !baixou.data) {
    return fail("not_found", "Foto não encontrada.", 404, { requestId });
  }
  const bytes = new Uint8Array(await baixou.data.arrayBuffer());
  const foto = farejarFoto(bytes);
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": foto?.mime ?? "application/octet-stream",
      "cache-control": "private, max-age=60",
      "x-request-id": requestId,
    },
  });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "catalogo", modulo: "catalogo", nivel: "opera" });
  if (!authz.ok) return authz.response;
  const db = createAdminClient();
  if (!(await lerModulo(db, authz.org.orgId))) {
    return fail("state_conflict", "Ligue o catálogo em Módulos para enviar a foto.", 409, { requestId });
  }
  const item = await itemDaEmpresa(authz.org.orgId, id);
  if (!item) return fail("not_found", "Item não encontrado.", 404, { requestId });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("invalid_request", "Envie a foto no formulário.", 400, { requestId });
  }
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) {
    return fail("invalid_request", "Escolha uma imagem PNG, JPG ou WebP.", 400, { requestId });
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const foto = farejarFoto(bytes);
  if (!foto) {
    return fail("invalid_request", "Use uma imagem PNG, JPG ou WebP de até 1,5 MB.", 400, { requestId });
  }
  const caminho = caminhoDaFoto(authz.org.orgId, id, foto.ext);
  if (repositorioConfigurado()) {
    const noR2 = await guardarNoRepositorio({
      organizationId: authz.org.orgId,
      key: caminho,
      body: bytes,
      contentType: foto.mime,
    });
    if (!noR2.ok) return fail("internal_error", "Não deu para guardar a foto.", 500, { requestId });
  } else {
    const subiu = await db.storage.from(BUCKET_DO_CATALOGO).upload(caminho, bytes, {
      contentType: foto.mime,
      upsert: true,
    });
    if (subiu.error) {
      return fail("internal_error", "Não deu para guardar a foto.", 500, { requestId });
    }
  }
  const { error } = await db
    .from("catalog_items")
    .update({ image_path: caminho, updated_at: new Date().toISOString() })
    .eq("organization_id", authz.org.orgId)
    .eq("id", id);
  if (error) {
    if (!repositorioConfigurado()) await db.storage.from(BUCKET_DO_CATALOGO).remove([caminho]);
    return fail("internal_error", "A foto subiu, mas o item não guardou o caminho.", 500, { requestId });
  }
  if (item.image_path && item.image_path !== caminho && !repositorioConfigurado()) {
    await db.storage.from(BUCKET_DO_CATALOGO).remove([item.image_path]);
  }
  await audit({
    action: "catalogo.foto_salva",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "catalog_item",
    resourceId: id,
    requestId,
  });
  return ok({ image_path: caminho }, { requestId });
}

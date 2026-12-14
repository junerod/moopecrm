/**
 * Fecha a proposta num PDF e, se o modelo for Word, preenche as chaves.
 * Não envia mensagem.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { textoDoItem, type Disponibilidade, type KindDoCatalogo, type ModoDePreco } from "@/lib/catalogo/item";
import {
  apagarDoRepositorio,
  chaveDoCrm,
  guardarNoRepositorio,
  lerDoRepositorio,
} from "@/lib/arquivos/repositorio";

import { preencherDocx, textoDoDocx } from "./docx-chaves";
import { listarEnderecos } from "./ficha-store";
import { valoresDaFicha, type PessoaDaFicha } from "./ficha";
import { pdfFechado } from "./pdf-fechado";

type Db = SupabaseClient;

export async function fecharProposta(
  db: Db,
  organizationId: string,
  contactId: string,
  propostaId: string,
  pessoa: PessoaDaFicha,
) {
  const { data, error } = await db
    .from("contact_proposals")
    .select("id, titulo, corpo, status, template_id, arquivo_docx_key, arquivo_pdf_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", propostaId)
    .maybeSingle();
  if (error || !data) return { ok: false as const, motivo: "proposta" as const };
  const proposta = data as {
    id: string;
    titulo: string | null;
    corpo: string;
    status: string;
    template_id: string | null;
    arquivo_docx_key: string | null;
    arquivo_pdf_key: string | null;
  };
  if (proposta.status === "enviada" || proposta.status === "recusada") {
    if (!proposta.arquivo_pdf_key) return { ok: false as const, motivo: "fechada" as const };
    return { ok: true as const, ja_fechada: true as const };
  }

  const enderecos = await listarEnderecos(db, organizationId, contactId);
  const valores = valoresDaFicha(pessoa, enderecos.ok ? enderecos.itens : []);
  let docxKey = proposta.arquivo_docx_key;

  if (proposta.template_id) {
    const modelo = await db
      .from("proposal_templates")
      .select("arquivo_key, origem")
      .eq("organization_id", organizationId)
      .eq("id", proposta.template_id)
      .maybeSingle();
    const arquivo = (modelo.data as { arquivo_key?: string | null; origem?: string } | null)?.arquivo_key;
    if (arquivo) {
      const baixou = await lerDoRepositorio(organizationId, arquivo);
      if (!baixou.ok) return { ok: false as const, motivo: "arquivo" as const };
      const preenchido = await preencherDocx(baixou.bytes, valores);
      const texto = await textoDoDocx(preenchido);
      docxKey = chaveDoCrm(organizationId, `propostas/${propostaId}`, "proposta.docx");
      const guardou = await guardarNoRepositorio({
        organizationId,
        key: docxKey,
        body: preenchido,
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      if (!guardou.ok) return { ok: false as const, motivo: guardou.motivo };
      if (texto.trim() && proposta.corpo.includes("{{")) {
        await db
          .from("contact_proposals")
          .update({ corpo: texto })
          .eq("organization_id", organizationId)
          .eq("id", propostaId);
        proposta.corpo = texto;
      }
    }
  }

  const linhas = await db
    .from("contact_proposal_items")
    .select("name, kind, unit, price_mode, price_cents, currency, quantity, availability")
    .eq("organization_id", organizationId)
    .eq("proposal_id", propostaId)
    .order("position", { ascending: true });
  const itens = ((linhas.data ?? []) as Record<string, unknown>[]).map((row) => ({
    nome: String(row.name),
    quantidade: Number(row.quantity) || 1,
    frase: textoDoItem({
      name: String(row.name),
      kind: (row.kind as KindDoCatalogo) || "servico",
      unit: typeof row.unit === "string" ? row.unit : null,
      price_mode: (row.price_mode as ModoDePreco) || "sob_consulta",
      price_cents: typeof row.price_cents === "number" ? row.price_cents : null,
      currency: typeof row.currency === "string" ? row.currency : "BRL",
      availability: (row.availability as Disponibilidade) || "disponivel",
    }),
  }));

  const pdf = await pdfFechado({
    titulo: proposta.titulo || "Proposta",
    corpo: proposta.corpo,
    linhas: itens,
  });
  const pdfKey = chaveDoCrm(organizationId, `propostas/${propostaId}`, "proposta.pdf");
  const subiu = await guardarNoRepositorio({
    organizationId,
    key: pdfKey,
    body: pdf,
    contentType: "application/pdf",
  });
  if (!subiu.ok) return { ok: false as const, motivo: subiu.motivo };
  if (proposta.arquivo_pdf_key && proposta.arquivo_pdf_key !== pdfKey) {
    await apagarDoRepositorio(organizationId, proposta.arquivo_pdf_key);
  }
  const { error: gravou } = await db
    .from("contact_proposals")
    .update({
      arquivo_docx_key: docxKey,
      arquivo_pdf_key: pdfKey,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", propostaId);
  if (gravou) return { ok: false as const, motivo: "erro" as const };
  return { ok: true as const, ja_fechada: false as const };
}

export async function bytesDoPdf(
  db: Db,
  organizationId: string,
  contactId: string,
  propostaId: string,
) {
  const { data, error } = await db
    .from("contact_proposals")
    .select("arquivo_pdf_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", propostaId)
    .maybeSingle();
  const key = (data as { arquivo_pdf_key?: string | null } | null)?.arquivo_pdf_key;
  if (error || !key) return { ok: false as const, motivo: "ausente" as const };
  const baixou = await lerDoRepositorio(organizationId, key);
  if (!baixou.ok) return { ok: false as const, motivo: baixou.motivo };
  return { ok: true as const, bytes: baixou.bytes };
}

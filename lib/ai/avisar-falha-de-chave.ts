/**
 * Quando a IA falha por crédito ou chave, alguém precisa ver isso na Central
 * no mesmo dia — não só olhando Execuções. Medido na Absoluta: de 19/12 de
 * manhã até 20/12 12:30 tudo falhou com "You have no credits remaining" e
 * ninguém foi avisado, porque o classificador chamava isso de erro desconhecido
 * e o item `job_dead` da fila era genérico.
 *
 * Um aviso aberto por organização. E-mail só na primeira vez, e só se o
 * mailserver estiver configurado. Falha de aviso não relança.
 *
 * Lê o mailserver de `process.env` de propósito: este módulo entra no seam
 * `runModelCall`, e puxar `lib/env` daqui faria todo teste do seam depender
 * do Zod de boot.
 */
import type pg from "pg";

import { logger } from "@/lib/logger";

const TITULO: Record<"limite_ou_saldo" | "credencial_recusada", string> = {
  limite_ou_saldo: "A IA parou: crédito ou cota do provedor acabou",
  credencial_recusada: "A IA parou: a chave do provedor foi recusada",
};

const CORPO: Record<"limite_ou_saldo" | "credencial_recusada", string> = {
  limite_ou_saldo:
    "O provedor recusou a chamada por falta de crédito ou cota. Recarregue o saldo ou troque a chave em Provedores de IA. Enquanto isso, o assistente não responde.",
  credencial_recusada:
    "O provedor recusou a chave. Confira ou troque a chave em Provedores de IA. Enquanto isso, o assistente não responde.",
};

export async function avisarFalhaDeChaveOuCredito(
  db: pg.Pool,
  entrada: { organizationId: string; codigo: "limite_ou_saldo" | "credencial_recusada" },
): Promise<void> {
  const titulo = TITULO[entrada.codigo];
  const corpo = CORPO[entrada.codigo];
  const { rows } = await db.query<{ id: string }>(
    `insert into agent_inbox_items (organization_id, kind, severity, title, body, ref_kind, ref_id)
     select $1, 'other', 'critical', $2, $3, 'ai_credentials', $1
      where not exists (
        select 1 from agent_inbox_items
         where organization_id = $1
           and kind = 'other'
           and status = 'open'
           and ref_kind = 'ai_credentials'
           and ref_id = $1
      )
     returning id`,
    [entrada.organizationId, titulo, corpo],
  );
  if (!rows[0]) return;

  try {
    const emails = await emailsDosAdmins(db, entrada.organizationId);
    if (emails.length === 0) return;
    await enviarAvisoPorEmail(emails, titulo, corpo);
  } catch (err) {
    logger.warn("[ia] aviso de crédito/chave: e-mail falhou", {
      organization_id: entrada.organizationId,
      erro: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
  }
}

async function emailsDosAdmins(db: pg.Pool, organizationId: string): Promise<string[]> {
  const { rows } = await db.query<{ email: string }>(
    `select distinct u.email
       from auth.users u
       join public.user_organizations uo on uo.user_id = u.id
      where uo.organization_id = $1
        and uo.revoked_at is null
        and uo.role in ('admin', 'manager')
        and u.email is not null
        and length(trim(u.email)) > 3`,
    [organizationId],
  );
  return rows.map((r) => r.email.trim()).filter(Boolean);
}

async function enviarAvisoPorEmail(emails: string[], subject: string, text: string): Promise<void> {
  const url = (process.env.MAILSERVER_URL ?? "").trim().replace(/\/$/, "");
  const key = (process.env.MAILSERVER_API_KEY ?? "").trim();
  const from = (process.env.MAILSERVER_FROM_EMAIL ?? process.env.MAILSERVER_FROM ?? "").trim();
  if (!url || !key || !from) return;
  for (const to of emails) {
    const res = await fetch(`${url}/enviar-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
      },
      body: JSON.stringify({ subject, body: text, from, to }),
    });
    if (!res.ok) {
      logger.warn("[ia] aviso de crédito/chave: mailserver recusou", {
        status: res.status,
      });
    }
  }
}

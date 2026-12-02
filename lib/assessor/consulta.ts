import type { createAdminClient } from "@/lib/supabase/admin";
import { listarConexoesCaidas } from "@/lib/channels/health";
import { getQueueStatus } from "@/lib/routing/queue";
import { CONVERSATION_QUEUE_STATUSES } from "@/lib/schemas";

import { mesmoTelefone, type ConsultaCrm } from "./comando";
import { lerAssessorNasSettings } from "./config";

type Admin = ReturnType<typeof createAdminClient>;

export type LinhaDoPainel = { title: string; detail?: string; tone?: "ok" | "warn" | "muted" };
export type BarraDoPainel = { label: string; value: number; display: string; total?: number };
export type AlertaDoPainel = { title: string; detail?: string; tone?: "ok" | "warn" | "muted" };
export type KpiDoPainel = { label: string; value: string; tone?: "ok" | "warn" | "muted" };

export type PainelCrm = {
  kind: "geral";
  title: string;
  subtitle?: string;
  org?: string;
  kpis: KpiDoPainel[];
  bars: BarraDoPainel[];
  barsTitle?: string;
  rows: LinhaDoPainel[];
  rowsTitle: string;
  alerts: AlertaDoPainel[];
  note: string;
};

export type ResultadoConsulta = {
  text: string;
  board: PainelCrm;
};

export type RecorteDoPainel = {
  kind: ConsultaCrm;
  orgNome: string;
  kpis: KpiDoPainel[];
  bars: BarraDoPainel[];
  rows: LinhaDoPainel[];
  alerts: AlertaDoPainel[];
};

const TITULOS: Record<ConsultaCrm, string> = {
  resumo: "Painel do CRM",
  dia: "Leads novos de hoje",
  novos: "Leads novos de hoje",
  semana: "Leads da semana",
  iniciados: "Atendimentos iniciados hoje",
  abertos: "Leads abertos",
  ganhos: "Ganhos de hoje",
  perdidos: "Perdidos de hoje",
  fila: "Fila de atendimento",
  funil: "Funil",
  respostas: "Quem falou hoje",
};

type LeadLinha = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  contact_id: string | null;
};

function inicioDoDiaSp(agora = new Date()): Date {
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  return new Date(`${hoje}T00:00:00-03:00`);
}

function horaSp(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function esperaEmTexto(segundos: number): string {
  if (segundos < 60) return `${segundos}s`;
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${h}h ${resto}min` : `${h}h`;
}

async function orgsDoTelefone(admin: Admin, phone: string) {
  const { data, error } = await admin.from("organizations").select("id, display_name, settings");
  if (error) throw new Error(error.message);
  return (data ?? []).filter((org) =>
    lerAssessorNasSettings(org.settings).contacts.some((c) => mesmoTelefone(c.phone, phone)),
  );
}

async function nomes(admin: Admin, organizationId: string, ids: string[]) {
  const unicos = [...new Set(ids.filter(Boolean))].slice(0, 40);
  if (!unicos.length) return new Map<string, { nome: string; fone: string }>();
  const { data } = await admin
    .from("contacts")
    .select("id, display_name, name, phone_number")
    .eq("organization_id", organizationId)
    .in("id", unicos);
  const mapa = new Map<string, { nome: string; fone: string }>();
  for (const c of data ?? []) {
    mapa.set(c.id, {
      nome: c.display_name || c.name || "Lead",
      fone: c.phone_number || "",
    });
  }
  return mapa;
}

async function contarLeads(
  admin: Admin,
  organizationId: string,
  filtro: { status?: string; createdDesde?: string; closedDesde?: string },
): Promise<number> {
  let q = admin
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);
  if (filtro.status) q = q.eq("status", filtro.status);
  if (filtro.createdDesde) q = q.gte("created_at", filtro.createdDesde);
  if (filtro.closedDesde) q = q.gte("closed_at", filtro.closedDesde);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function contarConversasNovas(admin: Admin, organizationId: string, desde: string): Promise<number> {
  const { count, error } = await admin
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", desde);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function listarLeads(
  admin: Admin,
  organizationId: string,
  filtro: { status?: string; createdDesde?: string; closedDesde?: string },
): Promise<LeadLinha[]> {
  let q = admin
    .from("crm_leads")
    .select("id, title, status, created_at, contact_id")
    .eq("organization_id", organizationId)
    .order(filtro.closedDesde ? "closed_at" : "created_at", { ascending: false })
    .limit(12);
  if (filtro.status) q = q.eq("status", filtro.status);
  if (filtro.createdDesde) q = q.gte("created_at", filtro.createdDesde);
  if (filtro.closedDesde) q = q.gte("closed_at", filtro.closedDesde);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as LeadLinha[];
}

function linhasDeLeads(
  leads: LeadLinha[],
  mapa: Map<string, { nome: string; fone: string }>,
): LinhaDoPainel[] {
  return leads.map((lead) => {
    const quem = lead.contact_id ? mapa.get(lead.contact_id) : undefined;
    return {
      title: quem?.nome || lead.title,
      detail: [horaSp(lead.created_at), lead.status === "open" ? "aberto" : lead.status, quem?.fone]
        .filter(Boolean)
        .join(" · "),
      tone: lead.status === "won" ? "ok" : lead.status === "lost" ? "muted" : lead.status === "open" ? "ok" : "muted",
    };
  });
}

async function funilAberto(admin: Admin, organizationId: string): Promise<BarraDoPainel[]> {
  const { data: stages, error: stageErr } = await admin
    .from("crm_stages")
    .select("id, name, position, is_won, is_lost, is_archived")
    .eq("organization_id", organizationId)
    .eq("is_archived", false)
    .order("position", { ascending: true });
  if (stageErr) throw new Error(stageErr.message);

  const { data: leads, error: leadErr } = await admin
    .from("crm_leads")
    .select("stage_id")
    .eq("organization_id", organizationId)
    .eq("status", "open");
  if (leadErr) throw new Error(leadErr.message);

  const por: Record<string, number> = {};
  for (const l of leads ?? []) {
    por[l.stage_id] = (por[l.stage_id] ?? 0) + 1;
  }
  const abertas = (stages ?? []).filter((s) => !s.is_won && !s.is_lost);
  const total = abertas.reduce((acc, s) => acc + (por[s.id] ?? 0), 0);
  return abertas.map((s) => {
    const value = por[s.id] ?? 0;
    return {
      label: s.name,
      value,
      display: String(value),
      total,
    };
  });
}

export function montarPainelCrm(recorte: RecorteDoPainel): ResultadoConsulta {
  const titulo = TITULOS[recorte.kind];
  const rows = recorte.rows.slice(0, 12);
  const kpis = recorte.kpis;
  const text = [
    `📋 *${titulo}*`,
    `_${recorte.orgNome}_`,
    kpis.length ? kpis.map((k) => `${k.label}: *${k.value}*`).join(" · ") : "Nada nesse recorte.",
    recorte.bars.length ? recorte.bars.map((b) => `• ${b.label} *${b.value}*`).join("\n") : null,
    recorte.alerts.length ? recorte.alerts.map((a) => `⚠️ ${a.title}`).join("\n") : null,
    ...rows.slice(0, 5).map((l) => `• *${l.title}*${l.detail ? ` — ${l.detail}` : ""}`),
    rows.length > 5 ? "O restante está no painel." : null,
  ]
    .filter((l): l is string => Boolean(l))
    .join("\n");

  return {
    text,
    board: {
      kind: "geral",
      title: titulo,
      subtitle: recorte.orgNome,
      org: recorte.orgNome,
      kpis,
      bars: recorte.bars.map((b) => ({
        ...b,
        display: b.display || String(b.value),
      })),
      barsTitle: recorte.bars.length ? "Funil" : undefined,
      rows,
      rowsTitle: titulo,
      alerts: recorte.alerts,
      note: "Link só desta consulta. Vale 24 horas.",
    },
  };
}

export async function consultarCrm(
  admin: Admin,
  phone: string,
  consulta: ConsultaCrm,
): Promise<ResultadoConsulta | null> {
  const orgs = await orgsDoTelefone(admin, phone);
  if (!orgs.length) return null;

  const inicio = inicioDoDiaSp();
  const desde =
    consulta === "semana" ? new Date(inicio.getTime() - 6 * 24 * 60 * 60 * 1000) : inicio;
  const orgNome = orgs.length === 1 ? orgs[0]?.display_name || "CRM" : "CRM";
  const inicioIso = inicio.toISOString();
  const desdeIso = desde.toISOString();

  const kpis: KpiDoPainel[] = [];
  const bars: BarraDoPainel[] = [];
  const rows: LinhaDoPainel[] = [];
  const alerts: AlertaDoPainel[] = [];

  for (const org of orgs) {
    if (consulta === "resumo") {
      const [novos, iniciados, abertos, ganhos, perdidos, fila, etapas, caidas, leads] = await Promise.all([
        contarLeads(admin, org.id, { createdDesde: inicioIso }),
        contarConversasNovas(admin, org.id, inicioIso),
        contarLeads(admin, org.id, { status: "open" }),
        contarLeads(admin, org.id, { status: "won", closedDesde: inicioIso }),
        contarLeads(admin, org.id, { status: "lost", closedDesde: inicioIso }),
        getQueueStatus(admin, org.id, new Date()),
        funilAberto(admin, org.id),
        listarConexoesCaidas(admin, org.id),
        listarLeads(admin, org.id, { createdDesde: inicioIso }),
      ]);
      kpis.push(
        { label: "Novos", value: String(novos), tone: novos ? "ok" : "muted" },
        { label: "Iniciados", value: String(iniciados), tone: iniciados ? "ok" : "muted" },
        { label: "Abertos", value: String(abertos), tone: abertos ? "ok" : "muted" },
        { label: "Ganhos", value: String(ganhos), tone: ganhos ? "ok" : "muted" },
        { label: "Perdidos", value: String(perdidos), tone: perdidos ? "warn" : "muted" },
        { label: "Fila", value: String(fila.queue_size), tone: fila.queue_size ? "warn" : "ok" },
      );
      bars.push(...etapas);
      for (const c of caidas) {
        alerts.push({
          title: `WhatsApp ${c.apelido} desconectado`,
          detail: c.status,
          tone: "warn",
        });
      }
      const mapa = await nomes(
        admin,
        org.id,
        leads.map((l) => l.contact_id || ""),
      );
      rows.push(...linhasDeLeads(leads, mapa));
      continue;
    }

    if (consulta === "funil") {
      const etapas = await funilAberto(admin, org.id);
      bars.push(...etapas);
      const total = etapas.reduce((acc, e) => acc + e.value, 0);
      kpis.push({ label: "No funil", value: String(total), tone: total ? "ok" : "muted" });
      for (const e of etapas) {
        rows.push({
          title: e.label,
          detail: `${e.value} aberto${e.value === 1 ? "" : "s"}`,
          tone: e.value ? "ok" : "muted",
        });
      }
      continue;
    }

    if (consulta === "fila") {
      const fila = await getQueueStatus(admin, org.id, new Date());
      kpis.push(
        { label: "Na fila", value: String(fila.queue_size), tone: fila.queue_size ? "warn" : "ok" },
        {
          label: "Espera mais antiga",
          value: fila.queue_size ? esperaEmTexto(fila.oldest_wait_seconds) : "—",
          tone: fila.oldest_wait_seconds > 15 * 60 ? "warn" : "muted",
        },
      );
      const { data: convs, error } = await admin
        .from("conversations")
        .select("id, contact_id, last_message_preview, last_inbound_at")
        .eq("organization_id", org.id)
        .is("assigned_to_user_id", null)
        .in("status", [...CONVERSATION_QUEUE_STATUSES])
        .order("last_inbound_at", { ascending: true })
        .limit(12);
      if (error) throw new Error(error.message);
      const mapa = await nomes(
        admin,
        org.id,
        (convs ?? []).map((c) => c.contact_id || ""),
      );
      for (const c of convs ?? []) {
        const quem = c.contact_id ? mapa.get(c.contact_id) : undefined;
        const espera = c.last_inbound_at
          ? esperaEmTexto(Math.max(0, Math.round((Date.now() - new Date(c.last_inbound_at).getTime()) / 1000)))
          : null;
        rows.push({
          title: quem?.nome || "Conversa",
          detail: [espera ? `${espera} na fila` : null, quem?.fone, (c.last_message_preview || "").slice(0, 60)]
            .filter(Boolean)
            .join(" · "),
          tone: "warn",
        });
      }
      continue;
    }

    if (consulta === "iniciados") {
      const total = await contarConversasNovas(admin, org.id, inicioIso);
      kpis.push({ label: "Iniciados hoje", value: String(total), tone: total ? "ok" : "muted" });
      const { data: convs, error } = await admin
        .from("conversations")
        .select("id, contact_id, last_message_preview, created_at")
        .eq("organization_id", org.id)
        .gte("created_at", inicioIso)
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw new Error(error.message);
      const mapa = await nomes(
        admin,
        org.id,
        (convs ?? []).map((c) => c.contact_id || ""),
      );
      for (const c of convs ?? []) {
        const quem = c.contact_id ? mapa.get(c.contact_id) : undefined;
        rows.push({
          title: quem?.nome || "Conversa",
          detail: [horaSp(c.created_at), quem?.fone, (c.last_message_preview || "").slice(0, 60)]
            .filter(Boolean)
            .join(" · "),
          tone: "ok",
        });
      }
      continue;
    }

    if (consulta === "respostas") {
      const { data: msgs, error } = await admin
        .from("messages")
        .select("contact_id, body, created_at")
        .eq("organization_id", org.id)
        .eq("direction", "inbound")
        .gte("created_at", inicioIso)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message);
      const vistos = new Set<string>();
      const mapa = await nomes(
        admin,
        org.id,
        (msgs ?? []).map((m) => m.contact_id).filter(Boolean),
      );
      for (const m of msgs ?? []) {
        if (!m.contact_id || vistos.has(m.contact_id)) continue;
        vistos.add(m.contact_id);
        const quem = mapa.get(m.contact_id);
        const trecho = (m.body || "").replace(/\s+/g, " ").trim().slice(0, 80);
        rows.push({
          title: quem?.nome || "Lead",
          detail: [horaSp(m.created_at), quem?.fone, trecho].filter(Boolean).join(" · "),
          tone: "warn",
        });
        if (rows.length >= 12) break;
      }
      kpis.push({ label: "Quem falou", value: String(vistos.size), tone: vistos.size ? "ok" : "muted" });
      continue;
    }

    const filtro =
      consulta === "ganhos"
        ? { status: "won", closedDesde: inicioIso }
        : consulta === "perdidos"
          ? { status: "lost", closedDesde: inicioIso }
          : consulta === "abertos"
            ? { status: "open" }
            : { createdDesde: desdeIso };

    const [total, leads] = await Promise.all([
      contarLeads(admin, org.id, filtro),
      listarLeads(admin, org.id, filtro),
    ]);
    kpis.push({
      label: "No recorte",
      value: String(total),
      tone: total ? (consulta === "perdidos" ? "warn" : "ok") : "muted",
    });
    const mapa = await nomes(
      admin,
      org.id,
      leads.map((l) => l.contact_id || ""),
    );
    rows.push(...linhasDeLeads(leads, mapa));
  }

  return montarPainelCrm({ kind: consulta, orgNome, kpis, bars, rows, alerts });
}

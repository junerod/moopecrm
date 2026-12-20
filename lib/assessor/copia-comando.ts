import { mesmoTelefone } from "./comando";
import type { AssessorContact } from "./config";

/** Quem pode ligar e desligar a cópia pelo Assessor. O resto do /crm continua fechado. */
export const TELEFONES_DA_COPIA = ["31984246434", "61996715985"] as const;

export type OrgParaCopia = {
  id: string;
  slug: string;
  display_name: string;
};

export type BuscaDeLogin =
  | { kind: "uma"; org: OrgParaCopia }
  | { kind: "varias"; orgs: OrgParaCopia[] }
  | { kind: "nenhuma" }
  | { kind: "vazio" };

export function normalizarLogin(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function podeLigarCopia(phone: string | null | undefined): boolean {
  return TELEFONES_DA_COPIA.some((autorizado) => mesmoTelefone(phone || "", autorizado));
}

export function nomeDoOperadorDaCopia(phone: string): string {
  if (mesmoTelefone(phone, "31984246434")) return "Tatiana";
  if (mesmoTelefone(phone, "61996715985")) return "June";
  return "";
}

/**
 * Acha a organização pelo login que a pessoa digitou.
 * `absoluta` casa com o slug `absoluta-locadora` antes de olhar o nome.
 */
export function acharOrgPorLogin(orgs: OrgParaCopia[], login: string): BuscaDeLogin {
  const alvo = normalizarLogin(login);
  if (!alvo) return { kind: "vazio" };

  const exact = orgs.filter((org) => normalizarLogin(org.slug) === alvo);
  if (exact.length === 1) return { kind: "uma", org: exact[0]! };
  if (exact.length > 1) return { kind: "varias", orgs: exact };

  const prefixo = orgs.filter((org) => {
    const slug = normalizarLogin(org.slug);
    return slug === alvo || slug.startsWith(alvo);
  });
  if (prefixo.length === 1) return { kind: "uma", org: prefixo[0]! };
  if (prefixo.length > 1) return { kind: "varias", orgs: prefixo };

  const contem = orgs.filter((org) => {
    const slug = normalizarLogin(org.slug);
    const nome = normalizarLogin(org.display_name);
    return slug.includes(alvo) || nome.includes(alvo);
  });
  if (contem.length === 1) return { kind: "uma", org: contem[0]! };
  if (contem.length > 1) return { kind: "varias", orgs: contem };
  return { kind: "nenhuma" };
}

/** Liga ou desliga a cópia só do telefone que pediu. Os outros contatos ficam. */
export function aplicarCopiaNoContato(
  contacts: AssessorContact[],
  phone: string,
  enabled: boolean,
  name = "",
): AssessorContact[] {
  const atual = contacts.find((c) => mesmoTelefone(c.phone, phone));
  if (atual) {
    return contacts.map((c) =>
      mesmoTelefone(c.phone, phone) ? { ...c, copyEnabled: enabled } : c,
    );
  }
  if (!enabled) return contacts;
  return [
    ...contacts,
    {
      id: `copia-${phone.replace(/\D/g, "").slice(-11)}`,
      name: name.trim().slice(0, 80),
      phone: phone.trim(),
      leadEnabled: false,
      replyEnabled: false,
      copyEnabled: true,
    },
  ];
}

export function listaDeLogins(orgs: OrgParaCopia[]): string {
  return orgs
    .slice(0, 8)
    .map((org) => `${org.slug} (${org.display_name})`)
    .join(", ");
}

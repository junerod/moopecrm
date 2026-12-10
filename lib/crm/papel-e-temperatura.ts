/**
 * Dois eixos que a Inbox mistura se forem um chip só.
 *
 * Papel é da PESSOA (equipe / lead / cliente). Temperatura é do NEGÓCIO
 * aberto (frio / morno / quente), escrita por gente — não é o score de IA.
 */

export const PAPEIS_DO_CONTATO = ["equipe", "lead", "cliente", "ignorado"] as const;
export type PapelDoContato = (typeof PAPEIS_DO_CONTATO)[number];

export const TEMPERATURAS_DO_LEAD = ["frio", "morno", "quente"] as const;
export type TemperaturaDoLead = (typeof TEMPERATURAS_DO_LEAD)[number];

/** Filtro da lista: comercial esconde equipe. */
export const FILTROS_DE_PAPEL = [
  "comercial",
  "equipe",
  "lead",
  "cliente",
  "ignorado",
  "todos",
] as const;
export type FiltroDePapel = (typeof FILTROS_DE_PAPEL)[number];

export const ROTULO_DO_PAPEL = {
  equipe: "Equipe",
  lead: "Lead",
  cliente: "Cliente",
  ignorado: "Ignorar",
} as const satisfies Record<PapelDoContato, string>;

export const DICA_DO_PAPEL = {
  lead: "Abre um negócio no funil. Use em quem ainda está em conversa de venda.",
  cliente: "Fica em Minhas, com a etiqueta no nome. Não abre card novo sozinho.",
  equipe: "Pessoa de dentro. Some da fila comercial.",
  ignorado: "Some da lista comercial. A pessoa continua podendo escrever.",
} as const satisfies Record<PapelDoContato, string>;

/** Texto do (?) ao lado de Marcar. Linguagem de quem atende no dia a dia. */
export const AJUDA_CLIENTE_E_IGNORAR = {
  titulo: "Cliente e Ignorar",
  cliente: [
    "A conversa continua em Minhas e na Fila. A etiqueta Cliente aparece ao lado do nome.",
    "A pessoa segue podendo mandar mensagem. Nada fica bloqueado.",
    "O sistema não abre um card novo no funil. Se já tinha card, ele continua. Quando precisar de um caso novo, alguém abre na mão.",
  ],
  ignorar: [
    "A conversa some da Fila e de Minhas. Essas abas mostram a visão Comercial, e Ignorar fica de fora dela.",
    "A conversa não é apagada. Ela aparece no filtro Ignorados. A pessoa continua podendo escrever.",
    "Também não abre card novo. O card que já existia continua no funil.",
    "Não é arquivo e não é pedido para parar de receber mensagem.",
  ],
} as const;

export const ROTULO_DA_TEMPERATURA = {
  frio: "Lead frio",
  morno: "Lead morno",
  quente: "Lead quente",
} as const satisfies Record<TemperaturaDoLead, string>;

export function ehPapelDoContato(v: unknown): v is PapelDoContato {
  return (PAPEIS_DO_CONTATO as readonly string[]).includes(v as string);
}

/** Equipe e ignorado: conversa existe, funil e nascimento automático não. */
export function papelForaDoFunil(papel: string | null | undefined): boolean {
  return papel === "equipe" || papel === "ignorado";
}

export function ehTemperaturaDoLead(v: unknown): v is TemperaturaDoLead {
  return v === "frio" || v === "morno" || v === "quente";
}

export type SeloDaPessoa =
  | { kind: "equipe"; texto: "Equipe" }
  | { kind: "ignorado"; texto: "Ignorar" }
  | { kind: "nao_salvo"; texto: "Nome do WhatsApp · não salvo" }
  | { kind: "cliente"; texto: "Cliente" }
  | { kind: "lead"; texto: string };

/**
 * O que cabe no header e na linha da lista — o papel primeiro.
 * Cliente / Lead / Equipe / Ignorar não somem atrás de “nome não salvo”:
 * o aviso de cadastro é outro chip (`precisaAvisarNomeNaoSalvo`).
 */
export function seloDaPessoa(entrada: {
  papel?: string | null;
  naoSalvo: boolean;
  temperatura?: string | null;
}): SeloDaPessoa | null {
  if (entrada.papel === "equipe") return { kind: "equipe", texto: "Equipe" };
  if (entrada.papel === "ignorado") return { kind: "ignorado", texto: "Ignorar" };
  if (entrada.papel === "cliente") return { kind: "cliente", texto: "Cliente" };
  if (entrada.papel === "lead") {
    const temp = ehTemperaturaDoLead(entrada.temperatura)
      ? ROTULO_DA_TEMPERATURA[entrada.temperatura]
      : "Lead";
    return { kind: "lead", texto: temp };
  }
  if (entrada.naoSalvo) {
    return { kind: "nao_salvo", texto: "Nome do WhatsApp · não salvo" };
  }
  return null;
}

/** Nome do WhatsApp ainda não foi gravado — e o papel já tem chip próprio. */
export function precisaAvisarNomeNaoSalvo(entrada: {
  papel?: string | null;
  naoSalvo: boolean;
}): boolean {
  return entrada.naoSalvo && ehPapelDoContato(entrada.papel);
}

export function temperaturaDoLeadAberto(
  leads:
    | Array<{ status?: string | null; temperatura?: string | null }>
    | null
    | undefined,
): string | null {
  const abertos = (leads ?? []).filter((l) => l.status === "open");
  const comTemp = abertos.find((l) => ehTemperaturaDoLead(l.temperatura));
  return comTemp?.temperatura ?? abertos[0]?.temperatura ?? null;
}

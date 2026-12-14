/**
 * Ficha do cliente. Nada aqui é obrigatório.
 * Endereço, qualificação e proposta nascem vazios e a pessoa preenche o que tiver.
 * A proposta não sai sozinha: a equipe ajusta e marca quando ela mesma enviou.
 */
import { z } from "zod";

export const PAPEIS_DE_ENDERECO = ["residencial", "empresa", "cobranca", "entrega"] as const;
export type PapelDeEndereco = (typeof PAPEIS_DE_ENDERECO)[number];

export const STATUS_DA_PROPOSTA = ["rascunho", "pronta", "enviada", "recusada"] as const;
export type StatusDaProposta = (typeof STATUS_DA_PROPOSTA)[number];

export const ESCOPOS_DO_MODELO = ["geral", "produto", "servico"] as const;
export type EscopoDoModelo = (typeof ESCOPOS_DO_MODELO)[number];

export const ORIGENS_DO_MODELO = ["texto", "docx"] as const;
export type OrigemDoModelo = (typeof ORIGENS_DO_MODELO)[number];

export const ROTULO_DO_ENDERECO: Record<PapelDeEndereco, string> = {
  residencial: "Residencial",
  empresa: "Empresa",
  cobranca: "Cobrança",
  entrega: "Entrega",
};

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((s) => (s ? s : undefined));

export const enderecoItemSchema = z
  .object({
    papel: z.enum(PAPEIS_DE_ENDERECO),
    mesmo_que: z.enum(PAPEIS_DE_ENDERECO).nullable().optional(),
    cep: texto(9),
    logradouro: texto(180),
    numero: texto(20),
    complemento: texto(80),
    bairro: texto(80),
    cidade: texto(80),
    uf: texto(2),
  })
  .refine((e) => !e.mesmo_que || e.mesmo_que !== e.papel, {
    message: "Um endereço não pode ser igual a ele mesmo.",
  })
  .refine((e) => !e.uf || e.uf.length === 2, { message: "UF tem 2 letras." });

export const enderecosSchema = z.object({
  itens: z
    .array(enderecoItemSchema)
    .max(4)
    .refine((itens) => new Set(itens.map((i) => i.papel)).size === itens.length, {
      message: "Cada papel de endereço entra uma vez.",
    }),
});

export const modeloSchema = z.object({
  nome: z.string().trim().min(1).max(140),
  corpo: z.string().max(8000).optional().default(""),
});

export const propostaSchema = z.object({
  template_id: z.string().uuid().nullable().optional(),
  titulo: texto(140),
  corpo: z.string().max(8000).optional(),
  status: z.enum(STATUS_DA_PROPOSTA).optional(),
  itens: z
    .array(
      z.object({
        catalog_item_id: z.string().uuid(),
        quantity: z.number().positive().max(9999),
      }),
    )
    .max(30)
    .optional(),
});

export interface EnderecoDaFicha {
  papel: PapelDeEndereco;
  mesmo_que?: PapelDeEndereco | null;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
}

export interface PessoaDaFicha {
  nome?: string | null;
  telefone?: string | null;
  email?: string | null;
}

export interface SugestaoDeCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export function soDigitosCep(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 8);
}

export function cepCompleto(valor: string): boolean {
  return soDigitosCep(valor).length === 8;
}

/** ViaCEP devolve `{ erro: true }` quando o CEP não existe. Número e complemento não vêm. */
export function lerSugestaoDeCep(corpo: unknown, cep: string): SugestaoDeCep | null {
  if (!corpo || typeof corpo !== "object") return null;
  const row = corpo as Record<string, unknown>;
  if (row.erro === true || row.erro === "true") return null;
  const cidade = typeof row.localidade === "string" ? row.localidade.trim() : "";
  const uf = typeof row.uf === "string" ? row.uf.trim() : "";
  if (!cidade || !uf) return null;
  return {
    cep,
    logradouro: typeof row.logradouro === "string" ? row.logradouro.trim() : "",
    bairro: typeof row.bairro === "string" ? row.bairro.trim() : "",
    cidade,
    uf,
  };
}

export function linhaDoEndereco(e: EnderecoDaFicha | undefined): string {
  if (!e) return "";
  const uf = e.uf ? e.uf.toUpperCase() : "";
  return [e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, uf, e.cep]
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

/** Um nível só. Cobrança "igual ao residencial" usa a linha do residencial. */
export function enderecoResolvido(
  itens: EnderecoDaFicha[],
  papel: PapelDeEndereco,
): EnderecoDaFicha | undefined {
  const proprio = itens.find((i) => i.papel === papel);
  if (!proprio) return undefined;
  if (!proprio.mesmo_que || proprio.mesmo_que === papel) return proprio;
  const alvo = itens.find((i) => i.papel === proprio.mesmo_que);
  if (!alvo || alvo.mesmo_que) return proprio;
  return { ...alvo, papel, mesmo_que: proprio.mesmo_que };
}

export function valoresDaFicha(
  pessoa: PessoaDaFicha,
  enderecos: EnderecoDaFicha[],
): {
  nome: string;
  telefone: string;
  email: string;
  endereco_residencial: string;
  endereco_empresa: string;
  endereco_cobranca: string;
  endereco_entrega: string;
} {
  return {
    nome: (pessoa.nome ?? "").trim(),
    telefone: (pessoa.telefone ?? "").trim(),
    email: (pessoa.email ?? "").trim(),
    endereco_residencial: linhaDoEndereco(enderecoResolvido(enderecos, "residencial")),
    endereco_empresa: linhaDoEndereco(enderecoResolvido(enderecos, "empresa")),
    endereco_cobranca: linhaDoEndereco(enderecoResolvido(enderecos, "cobranca")),
    endereco_entrega: linhaDoEndereco(enderecoResolvido(enderecos, "entrega")),
  };
}

/** Troca o que já está na ficha. O que falta continua como {{chave}} para a pessoa completar. */
export function montarProposta(
  modelo: string,
  pessoa: PessoaDaFicha,
  enderecos: EnderecoDaFicha[],
): string {
  const valores = valoresDaFicha(pessoa, enderecos);
  return modelo.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (token, chave: string) => {
    if (!(chave in valores)) return token;
    const valor = valores[chave as keyof typeof valores];
    return valor || token;
  });
}

export function camposEmAberto(corpo: string): string[] {
  const vistos = new Set<string>();
  for (const m of corpo.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) {
    vistos.add(m[1]!);
  }
  return [...vistos];
}

const PERGUNTA: Record<string, string> = {
  nome: "o nome completo",
  telefone: "o telefone",
  email: "o e-mail",
  cpf: "o CPF",
  endereco_residencial: "o endereço residencial",
  endereco_empresa: "o endereço da empresa",
  endereco_cobranca: "o endereço de cobrança",
  endereco_entrega: "o endereço de entrega",
};

/** Texto para a equipe pedir. Não envia e não grava a resposta sozinho. */
export function perguntaDoQueFalta(chaves: string[]): string {
  const partes = chaves.map((c) => PERGUNTA[c] ?? c).filter(Boolean);
  if (partes.length === 0) return "";
  if (partes.length === 1) return `Pode me passar ${partes[0]}?`;
  const ultimo = partes[partes.length - 1];
  return `Pode me passar ${partes.slice(0, -1).join(", ")} e ${ultimo}?`;
}

export const MODELOS_DE_PARTIDA: Array<{ nome: string; corpo: string }> = [
  {
    nome: "Apresentação",
    corpo:
      "Olá {{nome}},\n\nSegue o que combinamos na conversa.\n\nQualquer ajuste, é só responder por aqui.",
  },
  {
    nome: "Proposta simples",
    corpo:
      "Olá {{nome}},\n\nProposta para {{telefone}}.\n\nEndereço: {{endereco_residencial}}\n\nSe faltar algum dado, me avise que eu completo antes de seguir.",
  },
  {
    nome: "Entrega e cobrança",
    corpo:
      "Olá {{nome}},\n\nEntrega: {{endereco_entrega}}\nCobrança: {{endereco_cobranca}}\n\nConfere e me diz se posso seguir.",
  },
];

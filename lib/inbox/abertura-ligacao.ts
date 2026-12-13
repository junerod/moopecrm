/**
 * A primeira frase depois de uma ligação perdida.
 *
 * Lista fechada, uma vez por número, dentro da janela do canal, com teto.
 * O modelo não escreve esta linha. Quem escreve é a loja, neste módulo
 * quando ela ainda não gravou a dela.
 */
import { z } from "zod";

import { ABERTURA_LIGACAO, PACING_DEFAULTS, type PacingKnobs } from "@/lib/agent-engine/pacing/defaults";
import { horaEmSaoPaulo, saudacaoPeloHorario } from "@/lib/inbox/ligacao-perdida-ajuda";

export const CHAVE_ABERTURA_NO_CONTATO = "abertura_ligacao_em";

export const FRASES_PADRAO_ABERTURA = [
  "Aqui é o atendimento automático. Em que posso ajudar?",
  "Sou o atendimento automático. Pode me dizer o que você precisa?",
  "Atendimento automático por aqui. Como posso ajudar?",
  "O atendimento automático recebeu sua ligação. O que você precisa?",
  "Aqui é o automático. Me conta o que você precisa que eu sigo.",
] as const;

const SEM_LINK = /https?:|www\./i;
const DIZ_AUTOMATICO = /autom[aá]tico/i;

export const aberturaPatchSchema = z.object({
  ligada: z.boolean(),
  frases: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(180)
        .refine((s) => !SEM_LINK.test(s), "a frase não leva link"),
    )
    .min(1)
    .max(5),
});

export type ConfigAbertura = {
  ligada: boolean;
  frases: string[];
};

export type MotivoSemAbertura =
  | "desligado"
  | "nao_e_perdida"
  | "ja_enviou"
  | "humano"
  | "grupo"
  | "bloqueado"
  | "ja_conversou"
  | "sem_sessao"
  | "sem_endereco"
  | "fora_da_janela"
  | "teto"
  | "intervalo"
  | "sem_frase";

export type DecisaoAbertura =
  | { enviar: false; motivo: MotivoSemAbertura }
  | { enviar: true; texto: string };

export type FatosDaAbertura = {
  ligada: boolean;
  perdida: boolean;
  jaEnviou: boolean;
  humano: boolean;
  grupo: boolean;
  bloqueado: boolean;
  jaConversou: boolean;
  temEndereco: boolean;
  temSessao: boolean;
  agora: Date;
  aberturasNaUltimaHora: number;
  msDesdeAUltima: number | null;
  frases: readonly string[];
  semente: string;
  janela?: PacingKnobs;
};

function objeto(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

/** Liga só quando a loja gravou `settings.ligacoes.ligada = true`. O padrão é desligado. */
export function lerAbertura(settings: unknown): ConfigAbertura {
  const bag = objeto(objeto(settings)?.ligacoes);
  const ligada = bag?.ligada === true;
  const cruas = Array.isArray(bag?.frases) ? bag.frases : [];
  const frases = cruas
    .filter((f): f is string => typeof f === "string")
    .map((f) => f.replace(/\s+/g, " ").trim())
    .filter((f) => f.length > 0 && f.length <= 180 && !SEM_LINK.test(f))
    .slice(0, 5);
  return {
    ligada,
    frases: frases.length > 0 ? frases : [...FRASES_PADRAO_ABERTURA],
  };
}

export function pessoaNoComando(input: {
  silenciadoAte: string | null;
  atribuidoAUsuario: string | null;
  forcarHumano: boolean;
  agora: Date;
}): boolean {
  if (input.forcarHumano || input.atribuidoAUsuario) return true;
  const ate = input.silenciadoAte;
  if (!ate) return false;
  if (ate === "infinity") return true;
  const t = Date.parse(ate);
  return Number.isFinite(t) && t > input.agora.getTime();
}

export function ehDomingoEmSaoPaulo(agora: Date): boolean {
  const dia = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
  }).format(agora);
  return dia === "Sun";
}

export function dentroDaJanela(agora: Date, knobs: PacingKnobs = PACING_DEFAULTS): boolean {
  const hora = horaEmSaoPaulo(agora);
  if (hora < knobs.windowStartHour || hora >= knobs.windowEndHour) return false;
  if (!knobs.allowSunday && ehDomingoEmSaoPaulo(agora)) return false;
  return true;
}

/** A frase da loja entra. Se ela esqueceu de se apresentar, a linha diz que é automático. */
export function apresentaComoAutomatico(frase: string): string {
  const limpa = frase.replace(/\s+/g, " ").trim();
  if (!limpa || SEM_LINK.test(limpa)) return "";
  if (DIZ_AUTOMATICO.test(limpa)) return limpa;
  return `Atendimento automático. ${limpa}`;
}

export function indiceDaFrase(semente: string, tamanho: number): number {
  if (tamanho <= 1) return 0;
  let n = 0;
  for (let i = 0; i < semente.length; i++) n = (n + semente.charCodeAt(i)) % 997;
  return n % tamanho;
}

export function fraseEscolhida(frases: readonly string[], semente: string): string {
  const uteis = frases.map(apresentaComoAutomatico).filter((f) => f.length > 0);
  const lista = uteis.length > 0 ? uteis : FRASES_PADRAO_ABERTURA.map(apresentaComoAutomatico);
  return lista[indiceDaFrase(semente, lista.length)] ?? apresentaComoAutomatico(FRASES_PADRAO_ABERTURA[0]);
}

export function textoDaAbertura(agora: Date, corpo: string): string {
  return `${saudacaoPeloHorario(horaEmSaoPaulo(agora))}. ${corpo}`;
}

export function decidirAbertura(fatos: FatosDaAbertura): DecisaoAbertura {
  if (!fatos.perdida) return { enviar: false, motivo: "nao_e_perdida" };
  if (!fatos.ligada) return { enviar: false, motivo: "desligado" };
  if (fatos.grupo) return { enviar: false, motivo: "grupo" };
  if (fatos.bloqueado) return { enviar: false, motivo: "bloqueado" };
  if (fatos.humano) return { enviar: false, motivo: "humano" };
  if (fatos.jaEnviou) return { enviar: false, motivo: "ja_enviou" };
  if (fatos.jaConversou) return { enviar: false, motivo: "ja_conversou" };
  if (!fatos.temSessao) return { enviar: false, motivo: "sem_sessao" };
  if (!fatos.temEndereco) return { enviar: false, motivo: "sem_endereco" };
  if (!dentroDaJanela(fatos.agora, fatos.janela)) return { enviar: false, motivo: "fora_da_janela" };
  if (fatos.aberturasNaUltimaHora >= ABERTURA_LIGACAO.tetoPorHora) {
    return { enviar: false, motivo: "teto" };
  }
  if (
    fatos.msDesdeAUltima !== null &&
    fatos.msDesdeAUltima < ABERTURA_LIGACAO.intervaloMinimoMs
  ) {
    return { enviar: false, motivo: "intervalo" };
  }
  const corpo = fraseEscolhida(fatos.frases, fatos.semente);
  if (!corpo) return { enviar: false, motivo: "sem_frase" };
  return { enviar: true, texto: textoDaAbertura(fatos.agora, corpo) };
}

/** Contagem que falhou não vira envio. `null` é para o chamador parar. */
export function contagemDaHora(
  erro: boolean,
  linhas: { sent_at: string }[] | null,
  agora: Date,
): { aberturas: number; msDesde: number | null } | null {
  if (erro || !linhas) return null;
  const primeira = linhas[0]?.sent_at;
  if (!primeira) return { aberturas: linhas.length, msDesde: null };
  const t = Date.parse(primeira);
  if (!Number.isFinite(t)) return { aberturas: linhas.length, msDesde: 0 };
  return { aberturas: linhas.length, msDesde: agora.getTime() - t };
}

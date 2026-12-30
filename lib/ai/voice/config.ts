/**
 * Configuração e catálogo de vozes do atendimento por áudio.
 *
 * Vive em `ai_agents.config.voice` (jsonb) e é lida defensivamente em cada turno:
 * ausente ou corrompida sempre degrada para `enabled: false` (somente texto),
 * garantindo que nenhum agente passe a mandar áudio sem decisão explícita.
 */
import { z } from "zod";

export type GeneroDeVoz = "feminina" | "masculina";

export type ModoDeVoz =
  | "somente_texto"
  | "espelhar_cliente"
  | "inteligente"
  | "sempre_audio";

export type RegraParaValores = "combo" | "somente_texto" | "audio_e_texto";

export type PresetDeEntonacao =
  | "consultivo"
  | "direto"
  | "empatico"
  | "energetico";

export interface VozCatalogada {
  readonly id: VozOpenAiId;
  readonly nome: string;
  readonly genero: GeneroDeVoz;
  readonly perfil: string;
  readonly recomendada?: boolean;
}

export const VOZES_OPENAI_IDS = [
  "coral",
  "marin",
  "sage",
  "nova",
  "shimmer",
  "ash",
  "cedar",
  "onyx",
  "echo",
  "verse",
] as const;

export type VozOpenAiId = (typeof VOZES_OPENAI_IDS)[number];

export const CATALOGO_DE_VOZES: readonly VozCatalogada[] = [
  {
    id: "coral",
    nome: "Coral",
    genero: "feminina",
    perfil: "Calorosa, expressiva e natural para conversa no WhatsApp.",
    recomendada: true,
  },
  {
    id: "marin",
    nome: "Marin",
    genero: "feminina",
    perfil: "Conversacional, jovem e bem articulada.",
  },
  {
    id: "sage",
    nome: "Sage",
    genero: "feminina",
    perfil: "Serena, acolhedora e segura — ótima para clínicas e pós-venda.",
  },
  {
    id: "nova",
    nome: "Nova",
    genero: "feminina",
    perfil: "Clara, ágil e com boa energia comercial.",
  },
  {
    id: "shimmer",
    nome: "Shimmer",
    genero: "feminina",
    perfil: "Suave, gentil e tranquila.",
  },
  {
    id: "ash",
    nome: "Ash",
    genero: "masculina",
    perfil: "Natural, próximo e consultivo — ótimo para vendas consultivas.",
    recomendada: true,
  },
  {
    id: "cedar",
    nome: "Cedar",
    genero: "masculina",
    perfil: "Amigável, firme e equilibrado.",
  },
  {
    id: "onyx",
    nome: "Onyx",
    genero: "masculina",
    perfil: "Grave, seguro e executivo — ideal para B2B e jurídico.",
  },
  {
    id: "echo",
    nome: "Echo",
    genero: "masculina",
    perfil: "Claro, leve e versátil.",
  },
  {
    id: "verse",
    nome: "Verse",
    genero: "masculina",
    perfil: "Expressivo, dinâmico e descontraído.",
  },
] as const;

export interface DescricaoEntonacao {
  readonly id: PresetDeEntonacao;
  readonly rotulo: string;
  readonly resumo: string;
  readonly direcao: string;
}

export const PRESETS_DE_ENTONACAO: readonly DescricaoEntonacao[] = [
  {
    id: "consultivo",
    rotulo: "Acolhedor e consultivo",
    resumo: "Conversa natural de WhatsApp, próxima e sem soar como locução.",
    direcao:
      "Fale como um(a) atendente brasileiro(a) real gravando uma nota de voz simpática no WhatsApp. " +
      "Tom acolhedor, próximo, seguro e natural — jamais como locutor de rádio, propaganda ou leitura de roteiro. " +
      "Use cadência humana de conversa, pequenas pausas orgânicas na pontuação e entonação viva.",
  },
  {
    id: "direto",
    rotulo: "Direto e executivo",
    resumo: "Objetivo, firme e claro — ideal para B2B, financeiro e advocacia.",
    direcao:
      "Fale como um(a) especialista brasileiro(a) enviando um áudio objetivo e cortês no WhatsApp. " +
      "Tom claro, firme, confiante e profissional, sem rodeios e sem soar robótico. " +
      "Boa dicção, pausas limpas e ritmo constante.",
  },
  {
    id: "empatico",
    rotulo: "Calmo e empático",
    resumo: "Pausado, gentil e tranquilizador — ideal para clínicas e suporte.",
    direcao:
      "Fale como um(a) atendente brasileiro(a) paciente e atencioso(a) no WhatsApp. " +
      "Tom calmo, gentil, acolhedor e tranquilizador, com ritmo levemente pausado e respiração natural entre ideias.",
  },
  {
    id: "energetico",
    rotulo: "Ágil e comercial",
    resumo: "Sorridente, dinâmico e positivo — ideal para varejo e locadoras.",
    direcao:
      "Fale como um(a) vendedor(a) brasileiro(a) animado(a) e prestativo(a) mandando áudio no WhatsApp. " +
      "Tom sorridente, leve, ágil e envolvente, sem exagero de comercial de TV e mantendo naturalidade.",
  },
] as const;

export const entradaPronunciaSchema = z.object({
  escrito: z.string().trim().min(1).max(60),
  falar: z.string().trim().min(1).max(80),
});

export type EntradaPronuncia = z.infer<typeof entradaPronunciaSchema>;

export const agentVoiceConfigSchema = z.object({
  enabled: z.boolean().default(false),
  modo: z
    .enum(["somente_texto", "espelhar_cliente", "inteligente", "sempre_audio"])
    .default("espelhar_cliente"),
  regra_valores: z
    .enum(["combo", "somente_texto", "audio_e_texto"])
    .default("combo"),
  enviar_transcricao_junto: z.boolean().default(false),
  genero: z.enum(["feminina", "masculina"]).default("feminina"),
  voice: z.enum(VOZES_OPENAI_IDS).default("coral"),
  entonacao: z
    .enum(["consultivo", "direto", "empatico", "energetico"])
    .default("consultivo"),
  instrucoes_extras: z.string().trim().max(400).default(""),
  velocidade: z.number().min(0.85).max(1.2).default(1.02),
  max_chars_audio: z.number().int().min(120).max(800).default(380),
  limite_mensal_audios: z.number().int().min(0).max(50000).default(500),
  dicionario_pronuncia: z.array(entradaPronunciaSchema).max(50).default([]),
});

export type AgentVoiceConfig = z.infer<typeof agentVoiceConfigSchema>;

export const DEFAULT_AGENT_VOICE_CONFIG: AgentVoiceConfig =
  agentVoiceConfigSchema.parse({});

export function vozesDoGenero(genero: GeneroDeVoz): readonly VozCatalogada[] {
  return CATALOGO_DE_VOZES.filter((v) => v.genero === genero);
}

export function vozPadraoDoGenero(genero: GeneroDeVoz): VozOpenAiId {
  return genero === "masculina" ? "ash" : "coral";
}

export function buscarPresetDeEntonacao(
  id: PresetDeEntonacao,
): DescricaoEntonacao {
  return (
    PRESETS_DE_ENTONACAO.find((p) => p.id === id) ?? PRESETS_DE_ENTONACAO[0]!
  );
}

/**
 * Lê `ai_agents.config.voice` de forma defensiva.
 * Nunca lança: config ausente ou malformada volta ao padrão seguro (`enabled: false`).
 */
export function lerConfigVoz(rawConfig: unknown): AgentVoiceConfig {
  if (!rawConfig || typeof rawConfig !== "object") {
    return { ...DEFAULT_AGENT_VOICE_CONFIG };
  }
  const voiceRaw =
    "voice" in rawConfig &&
    rawConfig.voice &&
    typeof rawConfig.voice === "object"
      ? rawConfig.voice
      : rawConfig;
  const parsed = agentVoiceConfigSchema.safeParse(voiceRaw);
  if (!parsed.success) {
    return { ...DEFAULT_AGENT_VOICE_CONFIG };
  }
  return parsed.data;
}

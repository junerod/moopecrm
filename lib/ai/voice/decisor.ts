/**
 * Maestro de Entrega de Voz — decide de forma determinística se uma resposta
 * aprovada pelos guardrails sai como texto, nota de voz ou combo (texto + áudio
 * curto complementar).
 *
 * Regras de produto que diferenciam um atendimento premium de um bot irritante:
 *  1. Quem manda é a configuração do agente (default `enabled: false`).
 *  2. Se o cliente pediu para não receber áudio ("não posso ouvir", "manda escrito"),
 *     respeita na hora e responde em texto.
 *  3. Se a resposta traz valores, cotação, Pix, boleto, links ou lista grande,
 *     NUNCA manda só áudio — ou vai em modo Combo (valores na tela + áudio curto)
 *     ou vai somente em texto, conforme escolha da empresa.
 *  4. Respostas muito longas acima de `max_chars_audio` caem para texto (ou combo),
 *     evitando "podcast" de 1 minuto no WhatsApp do cliente.
 *  5. Teto mensal atingido → degrada silenciosamente para texto.
 */
import type { AgentVoiceConfig } from "./config";
import { gerarFalaCurtaDoCombo, normalizarTextoParaFala } from "./normalizer";

export interface UltimaEntradaCliente {
  type?: string | null;
  body?: string | null;
}

export type MotivoDecisaoVoz =
  | "voz_desligada"
  | "modo_somente_texto"
  | "cliente_pediu_texto"
  | "espelhar_cliente_escreveu"
  | "limite_mensal_atingido"
  | "texto_muito_curto"
  | "texto_muito_longo"
  | "valores_somente_texto"
  | "combo_dados_visuais"
  | "audio_natural"
  | "audio_com_transcricao";

export type PlanoDeEntregaDeVoz =
  | {
      acao: "texto";
      motivo: MotivoDecisaoVoz;
    }
  | {
      acao: "audio";
      textoFalado: string;
      transcricao: string;
      enviarTextoTambem: boolean;
      motivo: MotivoDecisaoVoz;
    }
  | {
      acao: "combo";
      textoPrincipal: string;
      textoFaladoCurto: string;
      transcricaoAudio: string;
      motivo: MotivoDecisaoVoz;
    };

const PADRAO_CLIENTE_PEDIU_TEXTO =
  /\b(n[aã]o\s+(posso|consigo|d[aá]\s+pra)\s+ouvir|sem\s+[aá]udio|manda\s+(escrito|por\s+texto|em\s+texto)|prefiro\s+(texto|escrito)|estou\s+em\s+reuni[aã]o|t[oô]\s+em\s+reuni[aã]o|escreve\s+por\s+favor|n[aã]o\s+mande?\s+[aá]udio)\b/i;

export function clientePediuParaNaoOuvirAudio(
  texto: string | null | undefined,
): boolean {
  if (!texto) return false;
  return PADRAO_CLIENTE_PEDIU_TEXTO.test(texto);
}

/**
 * Detecta conteúdo que o cliente precisa VER ou COPIAR na tela do WhatsApp:
 * valores em R$, Pix/boleto, links, protocolos longos ou listas estruturadas.
 */
export function contemDadosVisuais(texto: string): boolean {
  if (/R\$\s*\d/i.test(texto)) return true;
  if (/https?:\/\/|www\./i.test(texto)) return true;
  if (/\b(chave\s+pix|copia\s+e\s+cola|c[oó]digo\s+de\s+barras|linha\s+digit[aá]vel|boleto)\b/i.test(texto)) {
    return true;
  }
  // Chave Pix / protocolo / código alfanumérico longo (12+ dígitos ou código colável)
  if (/\b\d{12,}\b/.test(texto)) return true;
  // Lista/tabela com 3 ou mais bullets ou linhas numeradas
  const linhasDeLista = texto
    .split("\n")
    .filter((l) => /^\s*(?:[-•▪▸*]|\d+[.)])\s+\S/.test(l));
  if (linhasDeLista.length >= 3) return true;
  return false;
}

export function decidirEntregaDeVoz(input: {
  config: AgentVoiceConfig;
  textoAprovado: string;
  ultimaEntrada?: UltimaEntradaCliente | null;
  usadosNoMes?: number;
}): PlanoDeEntregaDeVoz {
  const { config, textoAprovado, ultimaEntrada, usadosNoMes = 0 } = input;
  const limpo = textoAprovado.trim();

  if (!config.enabled) {
    return { acao: "texto", motivo: "voz_desligada" };
  }
  if (config.modo === "somente_texto") {
    return { acao: "texto", motivo: "modo_somente_texto" };
  }
  if (
    config.limite_mensal_audios > 0 &&
    usadosNoMes >= config.limite_mensal_audios
  ) {
    return { acao: "texto", motivo: "limite_mensal_atingido" };
  }
  if (clientePediuParaNaoOuvirAudio(ultimaEntrada?.body)) {
    return { acao: "texto", motivo: "cliente_pediu_texto" };
  }

  const clienteMandouAudio = ultimaEntrada?.type === "audio";
  if (config.modo === "espelhar_cliente" && !clienteMandouAudio) {
    return { acao: "texto", motivo: "espelhar_cliente_escreveu" };
  }

  // Mensagem minúscula ("Ok!", "Sim!") não precisa virar áudio.
  if (limpo.length < 18) {
    return { acao: "texto", motivo: "texto_muito_curto" };
  }

  const temDadosVisuais = contemDadosVisuais(limpo);
  if (temDadosVisuais) {
    if (config.regra_valores === "somente_texto") {
      return { acao: "texto", motivo: "valores_somente_texto" };
    }
    if (config.regra_valores === "combo") {
      const falaCurta = gerarFalaCurtaDoCombo(limpo);
      return {
        acao: "combo",
        textoPrincipal: limpo,
        textoFaladoCurto: normalizarTextoParaFala(
          falaCurta,
          config.dicionario_pronuncia,
        ),
        transcricaoAudio: falaCurta,
        motivo: "combo_dados_visuais",
      };
    }
    // `audio_e_texto`: se couber no limite, manda áudio + texto na tela.
    if (limpo.length > config.max_chars_audio) {
      const falaCurta = gerarFalaCurtaDoCombo(limpo);
      return {
        acao: "combo",
        textoPrincipal: limpo,
        textoFaladoCurto: normalizarTextoParaFala(
          falaCurta,
          config.dicionario_pronuncia,
        ),
        transcricaoAudio: falaCurta,
        motivo: "combo_dados_visuais",
      };
    }
    const falado = normalizarTextoParaFala(limpo, config.dicionario_pronuncia);
    if (!falado) return { acao: "texto", motivo: "texto_muito_curto" };
    return {
      acao: "audio",
      textoFalado: falado,
      transcricao: limpo,
      enviarTextoTambem: true,
      motivo: "audio_com_transcricao",
    };
  }

  // Modo inteligente: se o cliente escreveu texto e a resposta ficou grande, fica em texto.
  if (limpo.length > config.max_chars_audio) {
    return { acao: "texto", motivo: "texto_muito_longo" };
  }

  if (config.modo === "inteligente" && !clienteMandouAudio && limpo.length > 260) {
    return { acao: "texto", motivo: "texto_muito_longo" };
  }

  const falado = normalizarTextoParaFala(limpo, config.dicionario_pronuncia);
  if (!falado || falado.length < 10) {
    return { acao: "texto", motivo: "texto_muito_curto" };
  }

  return {
    acao: "audio",
    textoFalado: falado,
    transcricao: limpo,
    enviarTextoTambem: config.enviar_transcricao_junto,
    motivo: config.enviar_transcricao_junto
      ? "audio_com_transcricao"
      : "audio_natural",
  };
}

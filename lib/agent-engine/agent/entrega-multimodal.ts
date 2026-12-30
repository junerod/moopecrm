/**
 * Orquestração multimodal de saída do agente:
 *  1. Maestro de Voz: decide texto / nota de voz / combo (texto com valores + áudio curto)
 *     DEPOIS da aprovação dos guardrails `before_send`, com fallback invisível para texto.
 *  2. Envio seguro de foto oficial de item do catálogo (`catalog_items.image_path`).
 *  3. Geração em memória e envio de tabela comparativa visual PNG com a marca da empresa.
 */
import type pg from 'pg';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { ChannelSendMedia, ChannelSendResult } from '../channel-adapter';
import type { LlmEdgeConfig } from '../edge/llm/credentials';
import type { Logger } from '../obs/logger';
import {
  DEFAULT_AGENT_VOICE_CONFIG,
  type AgentVoiceConfig,
} from '@/lib/ai/voice/config';
import {
  contarAudiosIaNoMesPool,
  resolverChaveOpenAiNoPool,
} from '@/lib/ai/voice/credencial';
import {
  decidirEntregaDeVoz,
  type UltimaEntradaCliente,
} from '@/lib/ai/voice/decisor';
import {
  montarInstrucoesDeVoz,
  openAiTtsProvider,
  type TtsProvider,
} from '@/lib/ai/voice/tts-provider';
import { carregarFotoDeItemDoCatalogo } from '@/lib/catalogo/carregar-foto';
import { armazenarMidiaDeSaidaDaIa } from '@/lib/messaging/media/armazenar-saida';
import { renderPriceCardPng } from '@/lib/messaging/price-card/render-png';
import {
  formatarTabelaWhatsapp,
  type PriceCardInput,
} from '@/lib/messaging/price-card/whatsapp-format';

export interface EnviarViaCanalFn {
  (payload: { body: string; media?: ChannelSendMedia }): Promise<ChannelSendResult>;
}

export interface MaestroDeVozDeps {
  pool: pg.Pool;
  supabase: SupabaseClient;
  llmCfg: LlmEdgeConfig;
  log: Logger;
  tenantId: string;
  conversationId: string;
  voiceConfig?: AgentVoiceConfig;
  ultimaEntrada?: UltimaEntradaCliente | null;
  enviarTextoEmBolhas: (texto: string) => Promise<ChannelSendResult>;
  enviarMensagemUnica: EnviarViaCanalFn;
  podeEnviarMaisUma: () => boolean;
  ttsProviderFactory?: (apiKey: string) => TtsProvider;
}

/**
 * Executa a entrega da resposta já aprovada pela cadeia `before_send`.
 * Qualquer erro de credencial, TTS ou upload degrada silenciosamente para texto.
 */
export async function entregarRespostaComMaestroDeVoz(
  finalBody: string,
  deps: MaestroDeVozDeps,
): Promise<ChannelSendResult> {
  const voiceConfig = deps.voiceConfig ?? DEFAULT_AGENT_VOICE_CONFIG;
  if (!voiceConfig.enabled) {
    return deps.enviarTextoEmBolhas(finalBody);
  }

  let usadosNoMes = 0;
  if (voiceConfig.limite_mensal_audios > 0) {
    try {
      usadosNoMes = await contarAudiosIaNoMesPool(deps.pool, deps.tenantId);
    } catch {
      usadosNoMes = 0;
    }
  }

  const plano = decidirEntregaDeVoz({
    config: voiceConfig,
    textoAprovado: finalBody,
    ultimaEntrada: deps.ultimaEntrada,
    usadosNoMes,
  });

  if (plano.acao === 'texto') {
    deps.log.info('entrega em texto pelo maestro de voz', { motivo: plano.motivo });
    return deps.enviarTextoEmBolhas(finalBody);
  }

  const openAiKey = await resolverChaveOpenAiNoPool(
    deps.pool,
    deps.llmCfg,
    deps.tenantId,
  );
  if (!openAiKey) {
    deps.log.warn('voz habilitada sem chave OpenAI — fallback para texto');
    return deps.enviarTextoEmBolhas(finalBody);
  }

  const tts = (deps.ttsProviderFactory ?? ((apiKey) => openAiTtsProvider({ apiKey })))(
    openAiKey,
  );
  const instructions = montarInstrucoesDeVoz(voiceConfig);

  const sintetizarESubir = async (textoFalado: string) => {
    const audio = await tts.synthesize({
      text: textoFalado,
      voice: voiceConfig.voice,
      speed: voiceConfig.velocidade,
      instructions,
    });
    const stored = await armazenarMidiaDeSaidaDaIa(deps.supabase, {
      organizationId: deps.tenantId,
      conversationId: deps.conversationId,
      buffer: audio.buffer,
      mime: audio.mime,
      prefixo: 'voz',
    });
    return { audio, stored };
  };

  if (plano.acao === 'combo') {
    // 1. Valores/Pix/links vão primeiro em texto claro na tela.
    const resultadoTexto = await deps.enviarTextoEmBolhas(plano.textoPrincipal);
    if (
      (resultadoTexto.kind !== 'sent' && resultadoTexto.kind !== 'already_sent') ||
      !deps.podeEnviarMaisUma()
    ) {
      return resultadoTexto;
    }
    // 2. Logo abaixo, áudio curto humano complementar (falha nunca anula o texto já entregue).
    try {
      const { audio, stored } = await sintetizarESubir(plano.textoFaladoCurto);
      await deps.enviarMensagemUnica({
        body: plano.transcricaoAudio,
        media: {
          kind: 'audio',
          storagePath: stored.storagePath,
          mime: stored.mime,
          sizeBytes: stored.sizeBytes,
          metadata: {
            voice_tts: {
              provider: audio.provider,
              model: audio.model,
              voice: audio.voice,
              chars: audio.chars,
              estimated_duration_sec: audio.estimatedDurationSec,
              mode: 'combo',
            },
          },
        },
      });
    } catch (err) {
      deps.log.warn('áudio complementar do combo falhou — texto com valores já enviado', {
        error: err instanceof Error ? err.message.slice(0, 160) : 'erro',
      });
    }
    return resultadoTexto;
  }

  // `plano.acao === 'audio'`
  try {
    const { audio, stored } = await sintetizarESubir(plano.textoFalado);
    const resultadoAudio = await deps.enviarMensagemUnica({
      body: plano.transcricao,
      media: {
        kind: 'audio',
        storagePath: stored.storagePath,
        mime: stored.mime,
        sizeBytes: stored.sizeBytes,
        metadata: {
          voice_tts: {
            provider: audio.provider,
            model: audio.model,
            voice: audio.voice,
            chars: audio.chars,
            estimated_duration_sec: audio.estimatedDurationSec,
            mode: plano.enviarTextoTambem ? 'audio_e_texto' : 'audio',
          },
        },
      },
    });

    if (
      plano.enviarTextoTambem &&
      (resultadoAudio.kind === 'sent' || resultadoAudio.kind === 'already_sent') &&
      deps.podeEnviarMaisUma()
    ) {
      await deps.enviarMensagemUnica({ body: plano.transcricao });
    }
    return resultadoAudio;
  } catch (err) {
    deps.log.warn('síntese de voz falhou — fallback automático para texto', {
      error: err instanceof Error ? err.message.slice(0, 160) : 'erro',
    });
    return deps.enviarTextoEmBolhas(finalBody);
  }
}

/**
 * Carrega a foto oficial de um item ativo do catálogo da organização e armazena
 * no bucket de envio da conversa (em memória, sem disco).
 */
export async function prepararFotoDeCatalogoParaEnvio(
  supabase: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string;
    itemId: string;
    caption?: string;
  },
): Promise<
  | {
      ok: true;
      legenda: string;
      nome: string;
      persistirParaEnvio: () => Promise<ChannelSendMedia>;
    }
  | { ok: false; motivo: string }
> {
  const carregada = await carregarFotoDeItemDoCatalogo(
    supabase,
    input.organizationId,
    input.itemId,
  );
  if (!carregada.ok) {
    const mensagens: Record<typeof carregada.motivo, string> = {
      desligado: 'O catálogo desta empresa está desligado.',
      nao_encontrado: 'Item do catálogo não encontrado ou inativo nesta empresa.',
      sem_foto: 'Este item não possui foto cadastrada.',
      erro_leitura: 'Não foi possível carregar a foto deste item agora.',
    };
    return { ok: false, motivo: mensagens[carregada.motivo] };
  }

  const legenda = input.caption?.trim() || carregada.foto.legendaPadrao;

  return {
    ok: true,
    legenda,
    nome: carregada.foto.nome,
    persistirParaEnvio: async () => {
      const stored = await armazenarMidiaDeSaidaDaIa(supabase, {
        organizationId: input.organizationId,
        conversationId: input.conversationId,
        buffer: carregada.foto.buffer,
        mime: carregada.foto.mime,
        prefixo: 'catalogo',
      });
      return {
        kind: 'image',
        storagePath: stored.storagePath,
        mime: stored.mime,
        sizeBytes: stored.sizeBytes,
        metadata: {
          catalog_item_id: carregada.foto.itemId,
          catalog_item_name: carregada.foto.nome,
        },
      };
    },
  };
}

/**
 * Renderiza a tabela comparativa em PNG com a identidade visual da organização
 * e armazena em memória para envio como imagem nítida no WhatsApp.
 */
export async function prepararTabelaVisualPngParaEnvio(
  supabase: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string;
    card: PriceCardInput;
    caption?: string;
  },
): Promise<{
  legenda: string;
  textoParaValidacao: string;
  media: ChannelSendMedia;
}> {
  let brandName = '';
  let accentHex = '#0F766E';
  try {
    const { data: org } = await supabase
      .from('organizations')
      .select('name, settings')
      .eq('id', input.organizationId)
      .maybeSingle();
    if (org) {
      const row = org as { name?: string | null; settings?: Record<string, unknown> | null };
      const branding =
        row.settings && typeof row.settings === 'object' && row.settings.branding && typeof row.settings.branding === 'object'
          ? (row.settings.branding as { name?: unknown; accent_hex?: unknown })
          : null;
      brandName =
        (typeof branding?.name === 'string' && branding.name.trim()) ||
        (typeof row.name === 'string' ? row.name.trim() : '');
      if (typeof branding?.accent_hex === 'string' && branding.accent_hex.trim()) {
        accentHex = branding.accent_hex.trim();
      }
    }
  } catch {
    // Segue com visual padrão elegante se a leitura de marca falhar.
  }

  const rendered = renderPriceCardPng(input.card, { brandName, accentHex });
  const stored = await armazenarMidiaDeSaidaDaIa(supabase, {
    organizationId: input.organizationId,
    conversationId: input.conversationId,
    buffer: rendered.buffer,
    mime: rendered.mime,
    prefixo: 'tabela',
  });

  const textoTabela = formatarTabelaWhatsapp(input.card);
  const legenda = input.caption?.trim() || `${input.card.title}${input.card.subtitle ? ` — ${input.card.subtitle}` : ''}`;

  return {
    legenda,
    // Todo o conteúdo numérico da tabela + legenda atravessa `before_send` / `quoteMatchGate`.
    textoParaValidacao: `${textoTabela}\n\n${legenda}`,
    media: {
      kind: 'image',
      storagePath: stored.storagePath,
      mime: stored.mime,
      sizeBytes: stored.sizeBytes,
      metadata: {
        price_table_image: {
          title: input.card.title,
          rows: input.card.rows.length,
          width: rendered.width,
          height: rendered.height,
        },
      },
    },
  };
}

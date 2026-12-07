/**
 * O maior prazo de cache que cada provedor aceita nesta versão do SDK.
 *
 * Não existe sessão aberta entre uma mensagem de WhatsApp e a seguinte. Cada
 * resposta é uma chamada HTTP nova, e o texto volta inteiro — o provedor não
 * guarda a conversa. O cache só muda o PREÇO do prefixo que chegou igual
 * (texto do agente + ferramentas). O histórico, que muda, continua inteiro.
 *
 * Tetos, lidos do SDK instalado, não escolhidos:
 * - Anthropic: `cache_control.ttl` só aceita `'5m'` ou `'1h'`. 1h é o máximo.
 *   A marca vai no prefixo (`stable-prefix.ts`), não aqui.
 * - OpenAI, modelos anteriores ao GPT-5.6: `prompt_cache_retention: '24h'`.
 * - OpenAI, GPT-5.6 em diante: `prompt_cache_options.ttl` só aceita `'30m'`.
 * - Google e OpenRouter: a chamada não tem um prazo para ligar. O Gemini cobra
 *   um cache implícito curto do lado dele; a OpenRouter repassa o que o modelo
 *   de trás aceitar, e um campo da OpenAI ali vira erro 400.
 */

export type PrazoDeCache = '1h' | '24h' | '30m' | 'nenhum';

export interface CacheDaChamada {
  prazo: PrazoDeCache;
  /** GPT-5.6 guarda só até a marca. Sem a marca, o histórico variável entraria no bloco. */
  breakpointExplicito: boolean;
  providerOptions?: {
    openai: {
      promptCacheKey: string;
      promptCacheRetention?: '24h';
      promptCacheOptions?: { mode: 'explicit'; ttl: '30m' };
    };
  };
}

function idDoModelo(model: string): string {
  const barra = model.lastIndexOf('/');
  return barra === -1 ? model : model.slice(barra + 1);
}

export function cacheDaChamada(input: {
  provider: string;
  model: string;
  organizationId: string;
}): CacheDaChamada {
  if (input.provider === 'anthropic') {
    return { prazo: '1h', breakpointExplicito: false };
  }
  if (input.provider !== 'openai') {
    return { prazo: 'nenhum', breakpointExplicito: false };
  }
  // A chave agrupa a organização, não a conversa: o prefixo é o mesmo para
  // todos os atendimentos. Chave por lead espalharia o cache e a hora (ou as
  // 24h) não se pagaria.
  const promptCacheKey = `org:${input.organizationId}`;
  if (idDoModelo(input.model).startsWith('gpt-5.6')) {
    return {
      prazo: '30m',
      breakpointExplicito: true,
      providerOptions: {
        openai: {
          promptCacheKey,
          promptCacheOptions: { mode: 'explicit', ttl: '30m' },
        },
      },
    };
  }
  return {
    prazo: '24h',
    breakpointExplicito: false,
    providerOptions: {
      openai: {
        promptCacheKey,
        promptCacheRetention: '24h',
      },
    },
  };
}

/** O provedor recusou o campo de cache. A chamada pode seguir sem ele. */
export function cacheRecusado(err: unknown): boolean {
  const partes: string[] = [];
  let atual: unknown = err;
  for (let i = 0; i < 4 && atual != null; i += 1) {
    if (atual instanceof Error) {
      partes.push(atual.message);
      atual = atual.cause;
      continue;
    }
    partes.push(typeof atual === 'string' ? atual : '');
    break;
  }
  return /prompt_cache/i.test(partes.join('\n'));
}

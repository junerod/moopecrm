/**
 * A resposta ao cliente não precisa raciocinar no máximo.
 *
 * O CRM já fechou o caso quando pôde. O que ainda cai no modelo é redigir.
 * Claude aceita low | medium | high | xhigh | max, e o comentário do SDK marca
 * high como padrão da opção. GPT aceita o mesmo eixo, com medium como padrão
 * quando a opção entra. Pedimos low nos dois. Classificador e fechamento não
 * passam por aqui.
 */

export type OpcoesDeEsforco = {
  anthropic?: { effort: 'low' };
  openai?: { reasoningEffort: 'low' };
};

export function esforcoDaResposta(provider: string, purpose: string): OpcoesDeEsforco | undefined {
  if (purpose !== 'agent_turn') return undefined;
  if (provider === 'anthropic') return { anthropic: { effort: 'low' } };
  if (provider === 'openai') return { openai: { reasoningEffort: 'low' } };
  return undefined;
}

import { cacheRecusado } from './cache-da-chamada';

type Pacote = { anthropic?: object; openai?: object };

/** Junta cache e esforço sem um apagar o namespace do outro. */
export function juntarOpcoesDoProvedor<A extends Pacote, B extends Pacote>(
  cache: A | undefined,
  esforco: B | undefined,
): A | B | (A & B) | undefined {
  if (cache === undefined) return esforco;
  if (esforco === undefined) return cache;
  const junto: Pacote = { ...cache, ...esforco };
  if (cache.openai && esforco.openai) junto.openai = { ...cache.openai, ...esforco.openai };
  if (cache.anthropic && esforco.anthropic) junto.anthropic = { ...cache.anthropic, ...esforco.anthropic };
  return junto as A & B;
}

/**
 * Uma recusa de campo não mata a resposta. Tira o campo recusado e chama de
 * novo. Os campos só saem, nunca voltam. No máximo três saídas.
 */
export async function chamarComRecuo<T>(
  chamar: (comCache: boolean, comEsforco: boolean) => Promise<T>,
  opts: {
    temCache: boolean;
    temEsforco: boolean;
    aoRecusarCache: () => void;
    aoRecusarEsforco: () => void;
  },
): Promise<T> {
  let comCache = true;
  let comEsforco = true;
  let ultimo: unknown;
  for (let i = 0; i < 3; i += 1) {
    try {
      return await chamar(comCache, comEsforco);
    } catch (err) {
      ultimo = err;
      const tiraCache = comCache && opts.temCache && cacheRecusado(err);
      const tiraEsforco = comEsforco && opts.temEsforco && esforcoRecusado(err);
      if (!tiraCache && !tiraEsforco) throw err;
      if (tiraCache) {
        comCache = false;
        opts.aoRecusarCache();
      }
      if (tiraEsforco) {
        comEsforco = false;
        opts.aoRecusarEsforco();
      }
    }
  }
  throw ultimo;
}

/** O provedor recusou o campo de esforço. A chamada pode seguir sem ele. */
export function esforcoRecusado(err: unknown): boolean {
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
  return /\beffort\b|reasoning_effort|reasoning effort/i.test(partes.join('\n'));
}

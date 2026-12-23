/**
 * O WhatsApp da locadora às vezes cai no atendente automático de outra
 * empresa. Responder esse robô vira conversa sem fim e ocupa o número.
 *
 * A regra é estreita: só cala quando o texto é o de um atendente virtual
 * alheio, ou o recado padrão desse robô pedindo botão ou frase curta.
 * Cliente de verdade continua sendo atendido.
 */

export function pareceAtendenteDeOutraEmpresa(texto: string | null | undefined): boolean {
  const t = String(texto || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  if (!t.trim()) return false;
  if (t.includes("assistente virtual da")) return true;
  if (t.includes("sou a assistente virtual")) return true;
  if (t.includes("nao entendi sua resposta") && t.includes("toque em um dos botoes")) return true;
  if (t.includes("a mensagem que voce enviou e muito grande") && t.includes("poucas palavras")) {
    return true;
  }
  if (t.includes("vi que seu numero e claro")) return true;
  return false;
}

export function conversaPareceAtendenteDeOutraEmpresa(
  textos: Array<string | null | undefined>,
): boolean {
  return textos.some((texto) => pareceAtendenteDeOutraEmpresa(texto));
}

function textoNormalizado(texto: string | null | undefined): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** A mesma mensagem chegou 3 vezes seguidas: o outro lado é robô, não cliente. */
export function mesmaMensagemRepetida(
  textos: Array<string | null | undefined>,
  vezes = 3,
): boolean {
  const limpos = textos.map(textoNormalizado).filter(Boolean);
  if (limpos.length < vezes) return false;
  const ultima = limpos[0];
  return limpos.slice(0, vezes).every((texto) => texto === ultima);
}

export function conversaDeveCalarRobo(
  textos: Array<string | null | undefined>,
): boolean {
  return conversaPareceAtendenteDeOutraEmpresa(textos) || mesmaMensagemRepetida(textos);
}

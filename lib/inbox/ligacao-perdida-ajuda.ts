/**
 * Rascunho e texto da aba Ligações.
 *
 * Nada daqui é enviado. A ligação só abre a conversa na lista. Quem manda
 * uma frase é o atendente, no botão Enviar, uma conversa por vez.
 */

export const COMPLEMENTO_PADRAO_LIGACAO = "Em que posso ajudar?";

export const TITULO_AJUDA_LIGACAO = "Ligações perdidas";

export const TEXTO_AJUDA_LIGACAO =
  "Esta aba mostra quem ligou e ninguém atendeu. O sistema não manda mensagem nenhuma sozinho. Isso é o que protege o número ligado no QR.";

export const PASSOS_AJUDA_LIGACAO = [
  "Abra a Caixa de entrada e toque em Ligações. A pessoa que ligou e ninguém atendeu aparece aqui. A chamada entra na lista e para. Nenhum texto sai para o WhatsApp por causa da ligação.",
  "A frase sugerida muda com o relógio de Brasília: Bom dia das 5h às 12h, Boa tarde das 12h às 18h, Boa noite no resto. O complemento é “Em que posso ajudar?”. Este é o lugar da frase. Ela não fica em outra tela.",
  "Colocar no campo só escreve o rascunho na caixa de texto. Não envia. Mude as palavras se quiser, para não repetir a mesma frase em todo mundo. O envio é o botão Enviar, uma conversa por vez.",
  "Uma frase, e espera a pessoa responder. Não mande a segunda antes disso. Escrever pelo celular ou por esta caixa usa o mesmo número do QR. O aviso de “digitando…” não muda o risco.",
  "Isso não é um disparo. O risco sobe quando o mesmo tipo de frase sai sozinho para vários números que nunca escreveram, ou quando muita conversa nova abre junta. Cinco saudações parecidas não resolvem isso. Esta aba não faz esse envio.",
  "Nada nesta tela promete que o WhatsApp nunca vai bloquear o número. O que ela garante: nada sai sem um atendente apertar Enviar, e a próxima frase espera a pessoa responder.",
  "Enviar por esta caixa pausa o automático nessa conversa. Deixe parado até a pessoa responder. Responder pelo WhatsApp do celular tira a conversa desta aba, e o automático segue na próxima mensagem dela. Chamada atendida no celular não precisa desta saudação.",
] as const;

/** Hora 0–23 no fuso America/Sao_Paulo. O Brasil não usa horário de verão. */
export function horaEmSaoPaulo(agora: Date): number {
  const h = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hourCycle: "h23",
  }).format(agora);
  return Number(h);
}

export function saudacaoPeloHorario(hora: number): "Bom dia" | "Boa tarde" | "Boa noite" {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

/** Rascunho. Não é mensagem enviada. */
export function rascunhoDeLigacao(
  agora: Date,
  complemento: string = COMPLEMENTO_PADRAO_LIGACAO,
): string {
  const saudacao = saudacaoPeloHorario(horaEmSaoPaulo(agora));
  const extra = complemento.trim();
  return extra ? `${saudacao}. ${extra}` : `${saudacao}.`;
}

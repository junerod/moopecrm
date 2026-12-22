/**
 * A IA volta quando a equipe some por 2 horas. Nesse retorno ela não pode
 * desfazer o que a equipe já disse: nem confirmar um orçamento antigo depois
 * de a equipe mandar outro valor, nem encerrar o fio que a equipe prometeu
 * continuar.
 */

export function valoresEmCentavos(texto: string): number[] {
  const achados: number[] = [];
  const re = /r\$\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const inteiro = Number(String(m[1]).replace(/\./g, ""));
    const cents = m[2] ? Number(m[2]) : 0;
    if (!Number.isFinite(inteiro) || !Number.isFinite(cents)) continue;
    achados.push(inteiro * 100 + cents);
  }
  return achados;
}

export function contradizValorDaEquipe(rascunho: string, textosDaEquipe: string[]): boolean {
  const daEquipe = new Set(textosDaEquipe.flatMap((texto) => valoresEmCentavos(texto)));
  if (daEquipe.size === 0) return false;
  const confirmaAntigo =
    /mesma condi[cç][aã]o|n[aã]o altera o or[cç]amento|mantendo essa mesma|n[aã]o deve aumentar/i.test(
      rascunho,
    );
  if (!confirmaAntigo) return false;
  return valoresEmCentavos(rascunho).some((valor) => !daEquipe.has(valor));
}

export function equipePrometeuContinuar(texto: string | null | undefined): boolean {
  return /vai falar com voc[eê]|s[oó] um minutinho|j[aá] te (retorno|chamo|ligo)|est[aá] vendo se d[aá]/i.test(
    String(texto || ""),
  );
}

export function encerraEnquantoEquipeContinua(rascunho: string): boolean {
  return /espero que d[eê] certo|se precisar falar sobre a loca[cç][aã]o,\s*me chama/i.test(rascunho);
}

export function vetoDaFalaContraAEquipe(input: {
  rascunho: string;
  textosDaEquipe: string[];
  ultimoTextoDaEquipe: string | null;
}): { code: string; message: string } | null {
  if (contradizValorDaEquipe(input.rascunho, input.textosDaEquipe)) {
    return {
      code: "valor_da_equipe",
      message:
        "A equipe já mandou outro valor. Não confirme o orçamento antigo e não diga que a tabela da equipe não vale. Fale o valor que a equipe enviou, ou passe para a equipe.",
    };
  }
  if (
    equipePrometeuContinuar(input.ultimoTextoDaEquipe) &&
    encerraEnquantoEquipeContinua(input.rascunho)
  ) {
    return {
      code: "equipe_ainda_continua",
      message:
        "A equipe prometeu continuar este atendimento. Não encerre a conversa. Diga que a equipe segue com o pedido.",
    };
  }
  return null;
}

/**
 * A consulta desta mensagem já voltou. A IA escreve em cima do fato e não
 * gasta outro passo na mesma ferramenta.
 */
export function aplicarFatoJaConsultado(
  instrucao: string,
  ferramentas: readonly string[],
  tools: Record<string, unknown>,
): { texto: string; tiradas: string[] } {
  const tiradas: string[] = [];
  for (const id of ferramentas) {
    if (!Object.prototype.hasOwnProperty.call(tools, id)) continue;
    delete tools[id];
    tiradas.push(id);
  }
  if (tiradas.length === 0 || instrucao === "") return { texto: instrucao, tiradas };
  return {
    texto:
      `${instrucao}\nNão chame de novo nesta mensagem: ${tiradas.join(", ")}. ` +
      "Use só o fato acima. Não invente valor, data, link nem modelo.",
    tiradas,
  };
}

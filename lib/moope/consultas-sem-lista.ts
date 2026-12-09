/**
 * A gestão não tem lista só de leitura destas consultas. A rota responde 404.
 * O turno não oferece a ferramenta, para o modelo não chamar e ainda escrever.
 */
export const CONSULTAS_SEM_LISTA = new Set([
  "moope_consultar_manutencao",
  "moope_consultar_multas",
  "moope_consultar_sinistros",
  "moope_consultar_vistoria",
  "moope_listar_unidades",
]);

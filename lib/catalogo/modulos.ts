/**
 * O catálogo da casa nasce desligado.
 * Ausente, null ou qualquer coisa que não seja `true` continua desligado.
 * Cobrança não tem interruptor aqui: ainda não emite boleto nem PIX.
 */

export const TOOL_CONSULTAR_CATALOGO = "crm_consultar_catalogo";

function interruptor(settings: unknown, chave: "catalogo" | "diagnostico"): boolean {
  if (!settings || typeof settings !== "object") return false;
  const modulos = (settings as { modulos?: unknown }).modulos;
  if (!modulos || typeof modulos !== "object") return false;
  return (modulos as { catalogo?: unknown; diagnostico?: unknown })[chave] === true;
}

export function catalogoLigado(settings: unknown): boolean {
  return interruptor(settings, "catalogo");
}

/**
 * O diagnóstico nasce ligado. Só desliga com `false` explícito.
 * Ausente, null ou lixo continuam ligados — o contrário do catálogo.
 */
export function diagnosticoLigado(settings: unknown): boolean {
  if (!settings || typeof settings !== "object") return true;
  const modulos = (settings as { modulos?: unknown }).modulos;
  if (!modulos || typeof modulos !== "object") return true;
  if (!Object.prototype.hasOwnProperty.call(modulos, "diagnostico")) return true;
  return (modulos as { diagnostico?: unknown }).diagnostico === true;
}

/**
 * Com o módulo ligado, a consulta entra no turno sozinha.
 * Desligado, some mesmo se alguém marcou a ferramenta na tela do assistente.
 */
export function comCatalogoNoTurno(toolIds: readonly string[], settings: unknown): string[] {
  const sem = toolIds.filter((id) => id !== TOOL_CONSULTAR_CATALOGO);
  if (!catalogoLigado(settings)) return sem;
  return [...sem, TOOL_CONSULTAR_CATALOGO];
}

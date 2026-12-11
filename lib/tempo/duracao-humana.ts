/**
 * Tempo que uma pessoa lê.
 *
 * Menos de 1 minuto fica "menos de 1 min". Menos de 1 hora fica em minutos.
 * A partir daí sobe para horas, dias e meses. O número em segundos continua
 * no contrato da API; esta frase é o que a tela mostra.
 */
export function duracaoHumana(segundos: number | null | undefined): string {
  if (segundos == null || !Number.isFinite(segundos)) return "—";
  const total = Math.max(0, Math.round(segundos));
  if (total < 60) return "menos de 1 min";

  if (total < 3600) {
    const min = Math.round(total / 60);
    return min === 1 ? "1 min" : `${min} min`;
  }

  if (total < 86_400) {
    const horas = Math.floor(total / 3600);
    const min = Math.round((total % 3600) / 60);
    const hora = horas === 1 ? "1 hora" : `${horas} horas`;
    if (min === 0) return hora;
    return `${hora} e ${min} min`;
  }

  const dias = Math.floor(total / 86_400);
  if (dias < 30) {
    const horas = Math.round((total % 86_400) / 3600);
    const dia = dias === 1 ? "1 dia" : `${dias} dias`;
    if (horas === 0) return dia;
    const hora = horas === 1 ? "1 hora" : `${horas} horas`;
    return `${dia} e ${hora}`;
  }

  const meses = Math.floor(dias / 30);
  const resto = dias % 30;
  const mes = meses === 1 ? "1 mês" : `${meses} meses`;
  if (resto === 0) return mes;
  const dia = resto === 1 ? "1 dia" : `${resto} dias`;
  return `${mes} e ${dia}`;
}

/** Idade que chegou em horas. 2934 vira "4 meses e 2 dias", não "2934h". */
export function tempoDecorrido(horas: number): string {
  if (!Number.isFinite(horas) || horas <= 0) return "menos de 1 min";
  return duracaoHumana(horas * 3600);
}

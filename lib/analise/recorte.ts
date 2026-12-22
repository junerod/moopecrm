import { podeVerModulo, type RetratoDeAcesso } from "@/lib/auth/acesso";
import type { Role } from "@/lib/auth/types";
import type { KpisDeSupervisao } from "@/lib/supervisao/kpis";

export function veNoDiagnostico(
  acesso: RetratoDeAcesso,
  modulo: "atendimento" | "funis",
  role: Role,
): boolean {
  return podeVerModulo(acesso, modulo, { role, minRole: "viewer" });
}

/** Consulta no diagnóstico só devolve o que a pessoa já pode abrir. */
export function recortarSupervisao(
  kpis: KpisDeSupervisao,
  acesso: RetratoDeAcesso,
  role: Role,
): KpisDeSupervisao {
  const atendimento = veNoDiagnostico(acesso, "atendimento", role);
  const funis = veNoDiagnostico(acesso, "funis", role);
  return {
    ...kpis,
    atendimento: atendimento
      ? kpis.atendimento
      : {
          fila: 0,
          espera_mais_antiga_s: 0,
          primeira_resposta_media_s: null,
          conversas_abertas: 0,
          conversas_por_atendente: [],
          fila_parada: 0,
          espera_da_fila_ativa_s: 0,
        },
    comercial: funis
      ? kpis.comercial
      : {
          ...kpis.comercial,
          leads_novos: 0,
          oportunidades_abertas: 0,
          sem_proxima_acao: 0,
          atrasadas: 0,
          ganhos: 0,
          perdidos: 0,
          conversao: null,
          demandas_abertas: 0,
        },
    funil: funis ? kpis.funil : [],
    ritmo: funis
      ? kpis.ritmo
      : {
          mediana_dias_ate_ganho: null,
          mediana_dias_ate_perda: null,
          ganhos_com_data: 0,
          perdas_com_data: 0,
        },
    saude: funis ? kpis.saude : [],
  };
}

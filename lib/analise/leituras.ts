/**
 * O que o chat da Análise pode chamar.
 *
 * É um recorte do catálogo MCP, só leitura, abaixo do teto de 20. Enviar
 * mensagem e mover funil não entram: esta conversa explica, não age.
 */
export const LEITURAS_DA_ANALISE = [
  "crm_get_queue_status",
  "crm_get_operation_snapshot",
  "crm_list_conversations",
  "crm_get_conversation",
  "crm_get_conversation_history",
  "crm_search_contacts",
  "crm_get_contact",
  "crm_list_leads",
  "crm_get_lead",
  "crm_identificar_cliente_moope",
  "crm_list_pipelines",
  "crm_list_followups",
  "crm_list_at_risk_leads",
  "crm_list_team_members",
  "crm_list_human_cases",
  "crm_list_appointments",
  "moope_consultar_disponibilidade",
  "moope_get_retrato",
  "moope_consultar_locacao",
] as const;

/** Passos do modelo depois do retrato. Acima disto a pergunta vira varredura. */
export const PASSOS_DA_ANALISE = 6;

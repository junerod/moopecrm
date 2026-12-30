/**
 * Consulta pontual: esta oportunidade, contato ou chave já é cliente da instalação?
 * Sem o gate da conta comercial a tool recusa e não lê o cadastro de tenants.
 */
import { z } from "zod";

import { identificarAlvoComercial } from "@/lib/comercial/enriquecer-mcp";
import type { McpToolDefinition } from "../types";

const inputShape = {
  lead_id: z.string().uuid().optional().describe("UUID da oportunidade."),
  contact_id: z.string().uuid().optional().describe("UUID do contato."),
  nome: z.string().min(2).max(200).optional().describe("Nome da empresa ou da pessoa."),
  telefone: z.string().min(8).max(30).optional().describe("Telefone, de preferência com DDI."),
  email: z.string().email().optional().describe("E-mail do contato ou do dono."),
  cnpj: z.string().min(11).max(20).optional().describe("CNPJ ou CPF, com ou sem máscara."),
};

export const crmIdentificarClienteMoope: McpToolDefinition<typeof inputShape> = {
  name: "crm_identificar_cliente_moope",
  description:
    "Diz se a oportunidade, o contato ou a chave informada já é cliente desta instalação. " +
    "CNPJ, e-mail, telefone ou vínculo confirmam. Nome único só marca possível; nome repetido é ambíguo e não escolhe. " +
    "Só a conta comercial autorizada recebe esta leitura. Não cria cadastro e não move o funil.",
  inputSchema: inputShape,
  category: "read",
  requiresRole: "agent",
  requiresScope: "mcp:read",
  handler: async (input, ctx) => {
    if (!input.lead_id && !input.contact_id && !input.nome && !input.telefone && !input.email && !input.cnpj) {
      return {
        encontrado: false,
        aviso: "Informe a oportunidade, o contato, o CNPJ, o telefone, o e-mail ou o nome.",
      };
    }
    const r = await identificarAlvoComercial(ctx, input);
    if ("recusado" in r) {
      return { encontrado: false, aviso: r.motivo };
    }
    return {
      encontrado: r.cliente_moope === "confirmado" || r.cliente_moope === "possivel",
      ...r,
    };
  },
};

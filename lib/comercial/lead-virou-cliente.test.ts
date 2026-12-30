import { describe, expect, it } from "vitest";

import { hashCpf } from "@/lib/contacts/cpf";

import {
  identificarClienteMoope,
  type SinaisDoLeadComercial,
  type TenantClienteMoope,
} from "./lead-virou-cliente";

const TENANT_A: TenantClienteMoope = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  display_name: "Auto Locação Sul",
  legal_name: "Auto Locacao Sul LTDA",
  cnpj: "11222333000181",
  status: "active",
  emails: ["dono@autolocacao.com.br"],
  telefones: ["+553198966398"],
  partner_tenant_id: "tenant-sul",
};

const TENANT_B: TenantClienteMoope = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  display_name: "Auto Locação Sul",
  legal_name: "Outra Razao",
  cnpj: "99888777000166",
  status: "active",
  emails: ["outro@exemplo.com"],
  telefones: ["+5511999998888"],
  partner_tenant_id: null,
};

function sinais(parcial: Partial<SinaisDoLeadComercial> = {}): SinaisDoLeadComercial {
  return {
    nomes: [],
    emails: [],
    telefones: [],
    documentos: [],
    hashesDocumento: [],
    vinculos: [],
    ...parcial,
  };
}

describe("identificarClienteMoope", () => {
  it("CNPJ confirma um tenant", () => {
    const r = identificarClienteMoope(sinais({ documentos: ["11.222.333/0001-81"] }), [TENANT_A, TENANT_B]);
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.criterio).toBe("cnpj");
    expect(r.tenant?.id).toBe(TENANT_A.id);
  });

  it("hash de documento confirma sem devolver o número", () => {
    const r = identificarClienteMoope(
      sinais({ hashesDocumento: [hashCpf("11222333000181")] }),
      [TENANT_A],
    );
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.criterio).toBe("cnpj");
  });

  it("e-mail do dono confirma", () => {
    const r = identificarClienteMoope(sinais({ emails: ["Dono@AutoLocacao.com.br"] }), [TENANT_A]);
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.criterio).toBe("email");
  });

  it("telefone com e sem o nono dígito confirma", () => {
    const r = identificarClienteMoope(sinais({ telefones: ["+5531998966398"] }), [TENANT_A]);
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.criterio).toBe("telefone");
  });

  it("vínculo persistido confirma", () => {
    const r = identificarClienteMoope(sinais({ vinculos: ["tenant-sul"] }), [TENANT_A]);
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.criterio).toBe("vinculo");
  });

  it("nome único é possível, nunca confirmado", () => {
    const r = identificarClienteMoope(sinais({ nomes: ["Auto Locação Sul"] }), [TENANT_A]);
    expect(r.cliente_moope).toBe("possivel");
    expect(r.criterio).toBe("nome");
    expect(r.tenant?.id).toBe(TENANT_A.id);
  });

  it("nome duplicado é ambíguo e não escolhe", () => {
    const r = identificarClienteMoope(sinais({ nomes: ["auto locacao sul"] }), [TENANT_A, TENANT_B]);
    expect(r.cliente_moope).toBe("ambiguo");
    expect(r.tenant).toBeNull();
  });

  it("chave forte em dois tenants é ambíguo", () => {
    const gemeo = { ...TENANT_B, cnpj: TENANT_A.cnpj };
    const r = identificarClienteMoope(sinais({ documentos: ["11222333000181"] }), [TENANT_A, gemeo]);
    expect(r.cliente_moope).toBe("ambiguo");
    expect(r.tenant).toBeNull();
  });

  it("sem sinal que case devolve nao", () => {
    const r = identificarClienteMoope(sinais({ nomes: ["Empresa Inexistente XYZ"] }), [TENANT_A]);
    expect(r.cliente_moope).toBe("nao");
    expect(r.tenant).toBeNull();
  });

  it("CNPJ vence nome de outro tenant", () => {
    const r = identificarClienteMoope(
      sinais({ documentos: ["11222333000181"], nomes: ["Auto Locação Sul"] }),
      [TENANT_A, TENANT_B],
    );
    expect(r.cliente_moope).toBe("confirmado");
    expect(r.tenant?.id).toBe(TENANT_A.id);
  });
});

import { describe, expect, it } from "vitest";

import {
  aplicarAlertaNoContato,
  EXEMPLOS_DE_CONSULTA,
  fraseAlertaLead,
  fraseConsultaCrm,
  mesmoTelefone,
  resolverConsultaDoAssessor,
} from "./comando";

describe("comando de alerta de lead", () => {
  it("reconhece ligar e desligar, e ignora o resto", () => {
    expect(fraseAlertaLead("Ligar alerta Lead")).toEqual({ kind: "lead", lado: "on" });
    expect(fraseAlertaLead("desligar alerta lead")).toEqual({ kind: "lead", lado: "off" });
    expect(fraseAlertaLead("ativar alerta leads")).toEqual({ kind: "lead", lado: "on" });
    expect(fraseAlertaLead("ligar alerta resposta")).toEqual({ kind: "resposta", lado: "on" });
    expect(fraseAlertaLead("desligar alerta resposta")).toEqual({ kind: "resposta", lado: "off" });
    expect(fraseAlertaLead("qual o alerta do lead de ontem")).toBeNull();
    expect(fraseAlertaLead("ligar alerta")).toBeNull();
    expect(fraseConsultaCrm("leads do dia")).toBe("dia");
    expect(fraseConsultaCrm("leads da semana")).toBe("semana");
    expect(fraseConsultaCrm("leads abertos")).toBe("abertos");
    expect(fraseConsultaCrm("quem respondeu hoje")).toBe("respostas");
    expect(fraseConsultaCrm("ligar alerta lead")).toBeNull();
  });

  it("liga o alerta só do telefone que pediu", () => {
    const lista = [
      { id: "a", name: "Ana", phone: "61911112222", leadEnabled: true, replyEnabled: true, copyEnabled: false },
      { id: "b", name: "Bruno", phone: "+55 11 98888-7777", leadEnabled: true, replyEnabled: true, copyEnabled: false },
    ];
    const depois = aplicarAlertaNoContato(lista, "5511988887777", "resposta", false);
    expect(depois[0]?.replyEnabled).toBe(true);
    expect(depois[1]?.replyEnabled).toBe(false);
    expect(depois[1]?.leadEnabled).toBe(true);
  });

  it("trata o nono dígito como o mesmo celular", () => {
    expect(mesmoTelefone("+55 61 99999-0000", "61999990000")).toBe(true);
    expect(mesmoTelefone("5561999990000", "556199990000")).toBe(true);
    expect(mesmoTelefone("11988887777", "21988887777")).toBe(false);
  });
});

describe("consulta do CRM no Assessor", () => {
  it("cada exemplo da tela classifica no kind anunciado", () => {
    for (const ex of EXEMPLOS_DE_CONSULTA) {
      expect(fraseConsultaCrm(ex.fala), ex.fala).toBe(ex.kind);
    }
  });

  it("entende o jeito que o cliente fala, não só a frase exata", () => {
    expect(fraseConsultaCrm("qtos leads novos")).toBe("novos");
    expect(fraseConsultaCrm("quantos leads novos")).toBe("novos");
    expect(fraseConsultaCrm("quantos leads novos temos hoje")).toBe("novos");
    expect(fraseConsultaCrm("me da o resumo")).toBe("resumo");
    expect(fraseConsultaCrm("painel")).toBe("resumo");
    expect(fraseConsultaCrm("como está o CRM")).toBe("resumo");
    expect(fraseConsultaCrm("quantos iniciados")).toBe("iniciados");
    expect(fraseConsultaCrm("qtos iniciados")).toBe("iniciados");
    expect(fraseConsultaCrm("atendimentos iniciados")).toBe("iniciados");
    expect(fraseConsultaCrm("conversas novas")).toBe("iniciados");
    expect(fraseConsultaCrm("como está o funil")).toBe("funil");
    expect(fraseConsultaCrm("ganhos de hoje")).toBe("ganhos");
    expect(fraseConsultaCrm("perdidos")).toBe("perdidos");
    expect(fraseConsultaCrm("fila de atendimento")).toBe("fila");
    expect(fraseConsultaCrm("quem falou hoje")).toBe("respostas");
    expect(fraseConsultaCrm("oi")).toBeNull();
    expect(fraseConsultaCrm("leads")).toBeNull();
  });

  it("enum explícito ganha do texto; texto classifica quando o enum falta", () => {
    expect(resolverConsultaDoAssessor({ consulta: "dia", text: "resumo" })).toBe("dia");
    expect(resolverConsultaDoAssessor({ text: "qtos leads novos" })).toBe("novos");
    expect(resolverConsultaDoAssessor({ consulta: "inventado", text: "painel" })).toBe("resumo");
    expect(resolverConsultaDoAssessor({})).toBeNull();
  });
});

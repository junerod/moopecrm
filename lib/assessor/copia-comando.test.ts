import { describe, expect, it } from "vitest";

import {
  acharOrgPorLogin,
  aplicarCopiaNoContato,
  podeLigarCopia,
} from "./copia-comando";

const ORGS = [
  { id: "1", slug: "absoluta-locadora", display_name: "Absoluta Rent a Car" },
  { id: "2", slug: "loc-2081", display_name: "ABSOLUTA2" },
  { id: "3", slug: "movego-locacoes", display_name: "MoveGo Locações" },
  { id: "4", slug: "loc-1368", display_name: "HOLDING MOVEGO - LOCACAO E GESTAO DE VEICULOS LTDA" },
];

describe("comando de cópia por login", () => {
  it("só Tatiana e o DEV ligam a cópia", () => {
    expect(podeLigarCopia("+5531984246434")).toBe(true);
    expect(podeLigarCopia("61996715985")).toBe(true);
    expect(podeLigarCopia("+5511999999999")).toBe(false);
    expect(podeLigarCopia("")).toBe(false);
  });

  it("absoluta e movego caem no slug principal, não no homônimo", () => {
    expect(acharOrgPorLogin(ORGS, "absoluta")).toEqual({ kind: "uma", org: ORGS[0] });
    expect(acharOrgPorLogin(ORGS, "absoluta-locadora")).toEqual({ kind: "uma", org: ORGS[0] });
    expect(acharOrgPorLogin(ORGS, "movego")).toEqual({ kind: "uma", org: ORGS[2] });
    expect(acharOrgPorLogin(ORGS, "absoluta2")).toEqual({ kind: "uma", org: ORGS[1] });
    expect(acharOrgPorLogin(ORGS, "nao-existe")).toEqual({ kind: "nenhuma" });
  });

  it("liga a cópia de quem pediu e não mexe no outro contato", () => {
    const lista = [
      {
        id: "june",
        name: "June",
        phone: "61996715985",
        leadEnabled: false,
        replyEnabled: false,
        copyEnabled: true,
      },
    ];
    const ligada = aplicarCopiaNoContato(lista, "31984246434", true, "Tatiana");
    expect(ligada).toHaveLength(2);
    expect(ligada[0]?.copyEnabled).toBe(true);
    expect(ligada[1]?.name).toBe("Tatiana");
    expect(ligada[1]?.copyEnabled).toBe(true);
    expect(ligada[1]?.leadEnabled).toBe(false);

    const desligada = aplicarCopiaNoContato(ligada, "31984246434", false);
    expect(desligada[0]?.copyEnabled).toBe(true);
    expect(desligada[1]?.copyEnabled).toBe(false);
  });
});

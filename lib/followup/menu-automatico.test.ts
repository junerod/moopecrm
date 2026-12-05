import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { menuDoBotDeveCalar } from "./menu-automatico";

describe("menuDoBotDeveCalar", () => {
  it("cala o menu quando a empresa já publicou um assistente", () => {
    expect(menuDoBotDeveCalar("bot", true)).toBe(true);
  });

  it("deixa o menu quando ninguém publicou assistente", () => {
    expect(menuDoBotDeveCalar("bot", false)).toBe(false);
  });

  it("não mexe em follow-up mesmo com assistente publicado", () => {
    expect(menuDoBotDeveCalar("followup", true)).toBe(false);
    expect(menuDoBotDeveCalar(null, true)).toBe(false);
  });
});

describe("o tick encerra o menu antes de mandar o texto", () => {
  it("botDeveFicarQuieto roda antes de processNode", () => {
    const src = readFileSync("lib/followup/engine.ts", "utf8");
    const fn = src.slice(src.indexOf("async function processEnrollment"));
    const corpo = fn.slice(0, fn.indexOf("processNode("));
    expect(corpo).toMatch(/botDeveFicarQuieto/);
    expect(corpo).toMatch(/paused_handoff/);
  });
});

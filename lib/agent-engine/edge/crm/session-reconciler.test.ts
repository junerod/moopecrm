import { describe, expect, it } from "vitest";

import { deveRetomarSessao } from "./session-reconciler";

/**
 * Caminho rápido do watchdog. FAILED com aparelho pareado não entra aqui:
 * a sonda de 30 minutos mora em `lib/channels/religamento.ts`. SCAN_QR_CODE
 * e STARTING já têm dono. Só STOPPED sobe na hora.
 */
describe("deveRetomarSessao", () => {
  it("retoma só STOPPED", () => {
    expect(deveRetomarSessao("STOPPED")).toBe(true);
    expect(deveRetomarSessao("stopped")).toBe(true);
  });

  it.each(["WORKING", "STARTING", "SCAN_QR_CODE", "FAILED", ""])(
    "não religa %s — ou já está no ar, ou precisa de humano",
    (status) => {
      expect(deveRetomarSessao(status)).toBe(false);
    },
  );
});

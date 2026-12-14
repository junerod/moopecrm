import { describe, expect, it } from "vitest";

import { deveDescartarCredencial } from "./reconectar";

describe("deveDescartarCredencial", () => {
  it("force sempre descarta, mesmo com o aparelho ainda pareado", () => {
    expect(deveDescartarCredencial("WORKING", true, "presente")).toBe(true);
    expect(deveDescartarCredencial("STOPPED", true, "presente")).toBe(true);
    expect(deveDescartarCredencial("FAILED", true, "presente")).toBe(true);
  });

  it("FAILED sem aparelho descarta — senão o start nunca emite QR", () => {
    expect(deveDescartarCredencial("FAILED", false, "ausente")).toBe(true);
    expect(deveDescartarCredencial("failed", false, "ausente")).toBe(true);
  });

  it("FAILED com o aparelho pareado NÃO descarta — o 503 deixa a credencial viva", () => {
    expect(deveDescartarCredencial("FAILED", false, "presente")).toBe(false);
    expect(deveDescartarCredencial("FAILED", false, "desconhecido")).toBe(false);
  });

  it.each(["STOPPED", "WORKING", "STARTING", "SCAN_QR_CODE", "", null, undefined])(
    "não descarta %s sem force — credencial no disco ainda pode valer",
    (status) => {
      expect(deveDescartarCredencial(status, false, "ausente")).toBe(false);
    },
  );
});

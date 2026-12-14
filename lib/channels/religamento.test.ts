import { describe, expect, it } from "vitest";

import {
  INTERVALO_SONDA_MS,
  decidirReligamento,
  pareamentoDoMe,
  pedidoAoTransporte,
} from "./religamento";

const AGORA = 1_700_000_000_000;

describe("decidirReligamento", () => {
  it("STOPPED sobe na hora — a credencial no disco ainda vale", () => {
    expect(
      decidirReligamento({
        status: "STOPPED",
        pareamento: "ausente",
        agoraMs: AGORA,
        ultimaSondaMs: AGORA,
      }),
    ).toBe("ja");
  });

  it("FAILED com o aparelho pareado sonda, e não de novo antes de 30 minutos", () => {
    expect(
      decidirReligamento({
        status: "FAILED",
        pareamento: "presente",
        agoraMs: AGORA,
        ultimaSondaMs: null,
      }),
    ).toBe("sonda");
    expect(
      decidirReligamento({
        status: "failed",
        pareamento: "presente",
        agoraMs: AGORA,
        ultimaSondaMs: AGORA - INTERVALO_SONDA_MS + 1,
      }),
    ).toBe("esperar");
    expect(
      decidirReligamento({
        status: "FAILED",
        pareamento: "presente",
        agoraMs: AGORA,
        ultimaSondaMs: AGORA - INTERVALO_SONDA_MS,
      }),
    ).toBe("sonda");
  });

  it("FAILED sem pareamento não sonda — aí o start não emite QR", () => {
    for (const pareamento of ["ausente", "desconhecido"] as const) {
      expect(
        decidirReligamento({
          status: "FAILED",
          pareamento,
          agoraMs: AGORA,
          ultimaSondaMs: null,
        }),
      ).toBe("nao");
    }
  });

  it.each(["WORKING", "STARTING", "SCAN_QR_CODE", ""])(
    "não mexe em %s — a rajada de 2s e o QR têm dono",
    (status) => {
      expect(
        decidirReligamento({
          status,
          pareamento: "presente",
          agoraMs: AGORA,
          ultimaSondaMs: null,
        }),
      ).toBe("nao");
    },
  );
});

describe("pedidoAoTransporte", () => {
  it("FAILED pede parar e subir — start sozinho é no-op com a sessão zumbi", () => {
    expect(pedidoAoTransporte("sonda")).toBe("parar-e-subir");
  });

  it("STOPPED só sobe, e o resto não mexe no transporte", () => {
    expect(pedidoAoTransporte("ja")).toBe("subir");
    expect(pedidoAoTransporte("esperar")).toBe("nada");
    expect(pedidoAoTransporte("nao")).toBe("nada");
  });
});

describe("pareamentoDoMe", () => {
  it("só conta pareado quando o transporte devolve um id", () => {
    expect(pareamentoDoMe({ id: "5511999999999@c.us" })).toBe("presente");
    expect(pareamentoDoMe({ id: "" })).toBe("ausente");
    expect(pareamentoDoMe({ id: null })).toBe("ausente");
    expect(pareamentoDoMe(null)).toBe("ausente");
    expect(pareamentoDoMe(undefined)).toBe("ausente");
  });
});

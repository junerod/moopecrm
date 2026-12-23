import { describe, expect, it } from "vitest";

import {
  conversaAguardaResposta,
  nomeDoContatoSemTelefone,
} from "@/lib/inbox/aguardando-resposta";

describe("conversaAguardaResposta", () => {
  it("cliente falou e ninguém respondeu", () => {
    expect(
      conversaAguardaResposta({
        last_inbound_at: "2026-12-23T12:00:00.000Z",
        last_outbound_at: null,
        status: "open",
      }),
    ).toBe(true);
  });

  it("cliente falou depois da nossa última mensagem", () => {
    expect(
      conversaAguardaResposta({
        last_inbound_at: "2026-12-23T13:00:00.000Z",
        last_outbound_at: "2026-12-23T12:00:00.000Z",
        status: "pending",
      }),
    ).toBe(true);
  });

  it("nós falamos por último — não espera", () => {
    expect(
      conversaAguardaResposta({
        last_inbound_at: "2026-12-23T12:00:00.000Z",
        last_outbound_at: "2026-12-23T12:05:00.000Z",
        status: "open",
      }),
    ).toBe(false);
  });

  it("conversa fechada não entra, mesmo com inbound mais novo", () => {
    expect(
      conversaAguardaResposta({
        last_inbound_at: "2026-12-23T13:00:00.000Z",
        last_outbound_at: "2026-12-23T12:00:00.000Z",
        status: "closed",
      }),
    ).toBe(false);
  });
});

describe("nomeDoContatoSemTelefone", () => {
  it("devolve o nome de gente", () => {
    expect(nomeDoContatoSemTelefone({ display_name: "Marina", phone_number: "+5511999" })).toBe(
      "Marina",
    );
  });

  it("não usa o telefone como nome", () => {
    expect(nomeDoContatoSemTelefone({ phone_number: "+5511999999999" })).toBeNull();
  });
});

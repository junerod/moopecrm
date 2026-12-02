import { describe, expect, it } from "vitest";
import { comRetry, telefonesQueFaltaram } from "./fanout";

describe("telefonesQueFaltaram", () => {
  const trio = ["+5531984246434", "+5561996715985", "+5519991853636"];

  it("o primeiro ok não dispensa os outros", () => {
    expect(
      telefonesQueFaltaram(
        {
          ok: false,
          results: [
            { phone: trio[0], ok: true },
            { phone: trio[1], ok: false, error: "zernio_send_failed" },
            { phone: trio[2], ok: false, error: "no_conversation" },
          ],
        },
        trio,
      ),
    ).toEqual([trio[1], trio[2]]);
  });

  it("sem results e ok falso tenta todos no WAHA", () => {
    expect(telefonesQueFaltaram({ ok: false, error: "timeout" }, trio)).toEqual(
      trio,
    );
  });

  it("todos ok: ninguém vai pro fallback", () => {
    expect(
      telefonesQueFaltaram(
        {
          ok: true,
          results: trio.map((phone) => ({ phone, ok: true })),
        },
        trio,
      ),
    ).toEqual([]);
  });
});

describe("comRetry", () => {
  it("tenta de novo e entrega na terceira", async () => {
    let n = 0;
    const out = await comRetry(3, async () => {
      n += 1;
      if (n < 3) throw new Error("falhou");
      return "ok";
    });
    expect(out).toBe("ok");
    expect(n).toBe(3);
  });

  it("esgota as tentativas", async () => {
    await expect(
      comRetry(2, async () => {
        throw new Error("sempre");
      }),
    ).rejects.toThrow("sempre");
  });
});

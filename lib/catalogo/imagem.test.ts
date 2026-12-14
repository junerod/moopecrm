import { describe, expect, it } from "vitest";

import { farejarFoto } from "./imagem";

describe("foto do catálogo", () => {
  it("aceita jpeg e png pelos bytes, e recusa o resto", () => {
    const jpeg = new Uint8Array(16);
    jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
    expect(farejarFoto(jpeg)?.ext).toBe("jpg");
    const png = new Uint8Array(16);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    expect(farejarFoto(png)?.ext).toBe("png");
    expect(farejarFoto(new Uint8Array(16))).toBeNull();
  });
});

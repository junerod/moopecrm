import { describe, expect, it } from "vitest";

import { urlDeEnvioDoDirect } from "./instagram";

describe("envio do Direct", () => {
  it("manda pelo host do Instagram, que é o login desta conta", () => {
    expect(urlDeEnvioDoDirect("v22.0", "1784")).toBe(
      "https://graph.instagram.com/v22.0/1784/messages",
    );
  });
});

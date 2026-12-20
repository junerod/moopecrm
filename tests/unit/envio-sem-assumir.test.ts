import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();

describe("enviar sem assumir", () => {
  it("o schema aceita assumir=false e o handler respeita", () => {
    const schema = readFileSync(path.join(RAIZ, "lib/schemas/messaging.ts"), "utf8");
    const handler = readFileSync(path.join(RAIZ, "app/api/v1/messages/_handler.ts"), "utf8");
    expect(schema).toMatch(/assumir: z\.boolean\(\)\.optional\(\)/);
    expect(handler).toMatch(/input\.assumir !== false/);
    expect(handler).toMatch(/assumirPeloEnvioHumano/);
  });

  it("a caixa oferece a opção e o devolver atualiza a lista na hora", () => {
    const composer = readFileSync(path.join(RAIZ, "components/inbox/Composer.tsx"), "utf8");
    const resume = readFileSync(path.join(RAIZ, "hooks/inbox/useResumeAiAttendance.ts"), "utf8");
    const send = readFileSync(path.join(RAIZ, "hooks/inbox/useSendMessage.ts"), "utf8");
    expect(composer).toMatch(/inbox-enviar-sem-assumir/);
    expect(composer).toMatch(/Enviar sem pausar o automático/);
    expect(resume).toMatch(/bot_silenced_until: null/);
    expect(send).toMatch(/\["conversation", args\.conversation_id\]/);
  });
});

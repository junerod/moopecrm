import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { buttonVariants } from "@/components/ui/button";

describe("controles compartilhados", () => {
  it("o botão usa o canto de 10px no claro e no escuro", () => {
    expect(buttonVariants()).toContain("rounded-[10px]");
    expect(buttonVariants()).not.toContain("rounded-sm");
  });

  it("janela, gaveta e alerta usam o véu do tema, não um preto fixo", () => {
    for (const arquivo of [
      "components/ui/dialog.tsx",
      "components/ui/sheet.tsx",
      "components/ui/alert-dialog.tsx",
    ]) {
      const src = readFileSync(arquivo, "utf8");
      expect(src).toContain("bg-[var(--color-overlay)]");
      expect(src).not.toContain("bg-black/80");
    }
  });
});

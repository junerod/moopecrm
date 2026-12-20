import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { buttonVariants } from "@/components/ui/button";

describe("controles compartilhados", () => {
  it("o botão usa o canto de 10px no claro e no escuro", () => {
    expect(buttonVariants()).toContain("rounded-[10px]");
    expect(buttonVariants()).not.toContain("rounded-sm");
  });

  it("lista aberta dentro da janela fica acima do véu — senão só a primeira opção aparece", () => {
    // A janela e a gaveta subiram para z-80/z-81. A lista do Select continuou
    // em z-50 e abria ATRÁS do véu: no cadastro de chave de IA o gatilho
    // mostrava "Anthropic (Claude)" e OpenAI, Google e OpenRouter ficavam
    // inalcançáveis. A altura da lista também não pode ser a do gatilho, ou
    // cabe uma opção só.
    const camadas = [
      "components/ui/select.tsx",
      "components/ui/dropdown-menu.tsx",
      "components/ui/popover.tsx",
      "components/ui/tooltip.tsx",
    ];
    for (const arquivo of camadas) {
      const src = readFileSync(arquivo, "utf8");
      expect(src, arquivo).toContain("z-[90]");
      expect(src, arquivo).not.toMatch(/["\s]z-50["\s]/);
    }
    const select = readFileSync("components/ui/select.tsx", "utf8");
    expect(select).not.toContain("h-[var(--radix-select-trigger-height)]");
    const dialogo = readFileSync("components/ui/dialog.tsx", "utf8");
    const gaveta = readFileSync("components/ui/sheet.tsx", "utf8");
    expect(dialogo).toContain("z-[81]");
    expect(gaveta).toContain("z-[81]");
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

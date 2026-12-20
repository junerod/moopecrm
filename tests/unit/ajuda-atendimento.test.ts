import { describe, expect, it } from "vitest";

import {
  CAMINHO_DA_AJUDA_PUBLICA,
  PDF_DA_AJUDA_PUBLICA,
  ROTULO_DA_AJUDA_PUBLICA,
  SECOES_DA_AJUDA,
  TELAS_DA_AJUDA,
  VISUAL_DA_SECAO,
} from "@/lib/ajuda/atendimento";
import { PORTAS_DO_ATENDIMENTO } from "@/app/app/settings/atendimento/_portas";
import { isPublicPath } from "@/lib/auth/public-paths";

describe("ajuda pública do atendimento", () => {
  it("abre sem sessão, a página, o PDF e as figuras", () => {
    expect(isPublicPath(CAMINHO_DA_AJUDA_PUBLICA)).toBe(true);
    expect(isPublicPath(PDF_DA_AJUDA_PUBLICA)).toBe(true);
    expect(isPublicPath("/ajuda/atendimento/01-hub.png")).toBe(true);
    expect(isPublicPath("/ajuda/atendimento/secreto")).toBe(false);
    expect(isPublicPath("/ajuda/outro")).toBe(false);
  });

  it("explica cada porta em linguagem simples, sem nome de produto", () => {
    const texto = [
      ROTULO_DA_AJUDA_PUBLICA,
      ...SECOES_DA_AJUDA.map((s) => `${s.titulo} ${s.resumo} ${s.passos.join(" ")}`),
      ...TELAS_DA_AJUDA.map((t) => t.titulo),
      ...PORTAS_DO_ATENDIMENTO.map((p) => `${p.titulo} ${p.texto}`),
    ].join("\n");
    expect(texto).toMatch(/Quem recebe a conversa/);
    expect(texto).toMatch(/Como a IA atende/);
    expect(texto).toMatch(/Próximo passo no card/);
    expect(texto).toMatch(/ponto de interrogação/i);
    expect(texto.toLowerCase()).not.toMatch(/deskcomm/);
    expect(Object.keys(VISUAL_DA_SECAO).sort()).toEqual(
      [...SECOES_DA_AJUDA.map((s) => s.id)].sort(),
    );
  });
});

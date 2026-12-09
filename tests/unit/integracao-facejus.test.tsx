import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FacejusConnectionClient } from "@/app/app/integrations/facejus/_client";
import { GuiaDoEscritorio } from "@/app/app/integrations/facejus/guia";
import { IA_NAO_RECEBE, PESSOA } from "@/lib/ajuda/escritorio";
import { NAV_DESTINATIONS } from "@/lib/navigation/registry";
import { portaDaConexao } from "@/lib/moope/porta-do-escritorio";

describe("porta da conexão", () => {
  it("não deixa locadora e escritório dividirem a mesma linha", () => {
    expect(portaDaConexao(null)).toBe("livre");
    expect(portaDaConexao(undefined)).toBe("livre");
    expect(portaDaConexao("juridico")).toBe("escritorio");
    expect(portaDaConexao("locadora")).toBe("locadora");
  });
});

describe("guia do escritório", () => {
  it("repete o que o código já envia e o que a inteligência não recebe", () => {
    render(<GuiaDoEscritorio />);
    const texto = screen.getByTestId("guia-do-escritorio").textContent ?? "";
    expect(texto).toContain(PESSOA[0]);
    expect(texto).toContain(IA_NAO_RECEBE[0]);
    expect(texto).toContain("Contrato e dívida não saem do escritório");
  });
});

describe("menu", () => {
  it("a integração do escritório tem porta no menu", () => {
    const item = NAV_DESTINATIONS.find((d) => d.href === "/app/integrations/facejus");
    expect(item?.sidebar).toBe(true);
    expect(item?.label).toBe("Integração FaceJus");
  });
});

describe("tela quando a empresa já é locadora", () => {
  it("não oferece criar a conexão do escritório por cima", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          data: {
            id: "cx",
            kind: "locadora",
            partner_webhook_url: null,
            inbound_key_prefix: "mop_aa",
            status: "active",
            public_url: "https://crm.exemplo",
          },
        }),
      })),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <FacejusConnectionClient />
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId("facejus-ocupado-pela-locadora")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Criar conexão do escritório" })).toBeNull();
  });
});

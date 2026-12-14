import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/auth/public-paths";
import {
  cabecalhoDeDesafio,
  CLIENTE_PUBLICO,
  desafioBate,
  documentoDoChatGpt,
  metadadosDoRecurso,
  metadadosDoServidor,
  retornoAceito,
} from "@/lib/mcp/oauth/contrato";
import { createHash } from "node:crypto";

describe("login do ChatGPT", () => {
  it("só aceita o retorno do ChatGPT", () => {
    expect(retornoAceito("https://chatgpt.com/connector_platform_oauth_redirect")).toBe(true);
    expect(retornoAceito("https://chatgpt.com/connector/oauth/abc_123")).toBe(true);
    expect(retornoAceito("https://evil.example/connector/oauth/abc")).toBe(false);
    expect(retornoAceito("http://chatgpt.com/connector/oauth/abc")).toBe(false);
    expect(retornoAceito("https://chatgpt.com/connector/oauth/abc/extra")).toBe(false);
  });

  it("confere o desafio S256", () => {
    const verifier = "a".repeat(50);
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    expect(desafioBate(verifier, challenge)).toBe(true);
    expect(desafioBate(verifier, `${challenge}x`)).toBe(false);
    expect(desafioBate("curto", challenge)).toBe(false);
  });

  it("aceita o documento que o ChatGPT envia no lugar do ID crm", () => {
    const id = "https://chatgpt.com/oauth/client.json";
    const doc = { client_id: id, redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"] };
    expect(documentoDoChatGpt(id, "https://chatgpt.com/connector_platform_oauth_redirect", doc)).toBe(true);
    expect(documentoDoChatGpt(id, "https://chatgpt.com/connector/oauth/abc", doc)).toBe(true);
    expect(documentoDoChatGpt("https://evil.example/client.json", "https://chatgpt.com/connector/oauth/abc", doc)).toBe(
      false,
    );
    expect(documentoDoChatGpt(id, "https://evil.example/callback", { client_id: id })).toBe(false);
  });

  it("anuncia a porta e o login, com o cliente fixo crm", () => {
    const recurso = metadadosDoRecurso("https://crm.exemplo.com");
    const servidor = metadadosDoServidor("https://crm.exemplo.com/");
    expect(recurso.resource).toBe("https://crm.exemplo.com/api/mcp");
    expect(servidor.authorization_endpoint).toBe("https://crm.exemplo.com/api/mcp/oauth/authorize");
    expect(servidor.registration_endpoint).toBe("https://crm.exemplo.com/api/mcp/oauth/register");
    expect(servidor.token_endpoint_auth_methods_supported).toEqual(["none"]);
    expect(cabecalhoDeDesafio("https://crm.exemplo.com")).toContain("oauth-protected-resource");
    expect(CLIENTE_PUBLICO).toBe("crm");
    expect(isPublicPath("/conectar-chatgpt")).toBe(true);
    expect(isPublicPath("/.well-known/oauth-authorization-server")).toBe(true);
    expect(isPublicPath("/.well-known/oauth-protected-resource/api/mcp")).toBe(true);
  });
});

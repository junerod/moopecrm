import { retornoAceito } from "@/lib/mcp/oauth/contrato";
import { registrarCliente } from "@/lib/mcp/oauth/loja";

export const dynamic = "force-dynamic";

/** Registro dinâmico. O ChatGPT chama isto e não precisa de um ID colado à mão. */
export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as {
    client_name?: unknown;
    redirect_uris?: unknown;
  } | null;
  const nome = typeof body?.client_name === "string" ? body.client_name.trim() : "ChatGPT";
  const pedidas = Array.isArray(body?.redirect_uris) ? body.redirect_uris : [];
  const uris = pedidas.filter((u): u is string => typeof u === "string" && retornoAceito(u)).slice(0, 5);
  if (uris.length === 0 || nome.length === 0) {
    return Response.json({ error: "invalid_client_metadata" }, { status: 400 });
  }
  try {
    const clientId = await registrarCliente(nome, uris);
    return Response.json(
      {
        client_id: clientId,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: nome.slice(0, 120),
        redirect_uris: uris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: "mcp:read",
      },
      { status: 201 },
    );
  } catch {
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}

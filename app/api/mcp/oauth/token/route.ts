import { desafioBate, ESCOPO_OAUTH } from "@/lib/mcp/oauth/contrato";
import { consumirCodigo, emitirPar, girarRefresh } from "@/lib/mcp/oauth/loja";

export const dynamic = "force-dynamic";

async function campos(req: Request): Promise<Record<string, string>> {
  const tipo = req.headers.get("content-type") ?? "";
  if (tipo.includes("application/json")) {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const saida: Record<string, string> = {};
    for (const [k, v] of Object.entries(body ?? {})) {
      if (typeof v === "string") saida[k] = v;
    }
    return saida;
  }
  const texto = await req.text();
  return Object.fromEntries(new URLSearchParams(texto));
}

function recusa(erro: string, status = 400): Response {
  return Response.json({ error: erro }, { status });
}

export async function POST(req: Request): Promise<Response> {
  const form = await campos(req);
  const grant = form.grant_type ?? "";
  const clientId = form.client_id ?? "";
  if (!clientId) return recusa("invalid_client");

  try {
    if (grant === "authorization_code") {
      const code = form.code ?? "";
      const redirectUri = form.redirect_uri ?? "";
      const verifier = form.code_verifier ?? "";
      const sessao = await consumirCodigo(code, clientId, redirectUri);
      if (!sessao || !desafioBate(verifier, sessao.codeChallenge)) return recusa("invalid_grant");
      const par = await emitirPar({
        organizationId: sessao.organizationId,
        userId: sessao.userId,
        role: sessao.role,
        clientId: sessao.clientId,
      });
      return Response.json({
        access_token: par.accessToken,
        token_type: "Bearer",
        expires_in: par.expiresIn,
        refresh_token: par.refreshToken,
        scope: ESCOPO_OAUTH,
      });
    }
    if (grant === "refresh_token") {
      const par = await girarRefresh(form.refresh_token ?? "", clientId);
      if (!par) return recusa("invalid_grant");
      return Response.json({
        access_token: par.accessToken,
        token_type: "Bearer",
        expires_in: par.expiresIn,
        refresh_token: par.refreshToken,
        scope: ESCOPO_OAUTH,
      });
    }
    return recusa("unsupported_grant_type");
  } catch {
    return recusa("server_error", 500);
  }
}

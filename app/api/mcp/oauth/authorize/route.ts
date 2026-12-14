import { retornoAceito } from "@/lib/mcp/oauth/contrato";
import { origemDesta } from "@/lib/mcp/oauth/origem";

export const dynamic = "force-dynamic";

/** O ChatGPT chega aqui. A tela de login é a desta instalação. */
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  if (!retornoAceito(redirectUri)) {
    return new Response("Endereço de retorno não aceito.", {
      status: 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const destino = new URL("/conectar-chatgpt", origemDesta(req));
  url.searchParams.forEach((valor, chave) => destino.searchParams.set(chave, valor));
  return Response.redirect(destino, 302);
}

import { metadadosDoServidor } from "@/lib/mcp/oauth/contrato";
import { origemDesta } from "@/lib/mcp/oauth/origem";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  return Response.json(metadadosDoServidor(origemDesta(req)));
}

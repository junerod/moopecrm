import { validateBearerToken, McpAuthError } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  try {
    const auth = await validateBearerToken(req.headers.get("authorization"));
    return Response.json({ sub: auth.actor.id });
  } catch (err) {
    const status = err instanceof McpAuthError ? err.httpStatus : 401;
    return Response.json({ error: "invalid_token" }, { status });
  }
}

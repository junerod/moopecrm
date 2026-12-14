import { env } from "@/lib/env";

import { origemDoPedido } from "./contrato";

/** A origem que o ChatGPT vai gravar. O host do pedido vence o endereço de desenvolvimento. */
export function origemDesta(req: Request): string {
  return (
    origemDoPedido(
      req.headers.get("x-forwarded-host") ?? req.headers.get("host"),
      req.headers.get("x-forwarded-proto"),
    ) ?? env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")
  );
}

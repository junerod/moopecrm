import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/LoginForm";
import { Button } from "@/components/ui/button";
import { branding } from "@/lib/branding";
import { loadAuthUser, mfaEmDivida, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { retornoAceito } from "@/lib/mcp/oauth/contrato";

import { autorizarChatGpt } from "./autorizar";

export const dynamic = "force-dynamic";

const ERROS: Record<string, string> = {
  pedido: "Este pedido de conexão não é válido. Volte ao ChatGPT e crie o conector de novo.",
  papel: "Esta conta não lê a operação. Entre com um gerente ou administrador.",
  cliente: "Este conector não está registrado. No ChatGPT, use o registro dinâmico ou o ID crm.",
};

export default async function ConectarChatGptPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  const um = (chave: string) => {
    const v = q[chave];
    return typeof v === "string" ? v : "";
  };
  const erro = ERROS[um("erro")] ?? null;
  const redirectUri = um("redirect_uri");
  const clientId = um("client_id");
  const challenge = um("code_challenge");
  const method = um("code_challenge_method");
  const state = um("state");
  const pedidoValido =
    retornoAceito(redirectUri) &&
    method === "S256" &&
    challenge.length >= 43 &&
    state.length > 0 &&
    clientId.length > 0;

  const volta = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: method,
    state,
  });
  if (um("scope")) volta.set("scope", um("scope"));
  const next = `/conectar-chatgpt?${volta.toString()}`;

  const user = await loadAuthUser();
  if (user && pedidoValido && (await mfaEmDivida())) {
    redirect(`/login/mfa?next=${encodeURIComponent(next)}`);
  }
  const org = user ? await resolveActiveOrg(user) : null;
  const pode = Boolean(org && ROLE_RANK[org.role] >= ROLE_RANK.manager);

  return (
    <div className="space-y-6">
      <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4 text-center">
        <h1 className="text-xl font-semibold !text-white">Conectar o ChatGPT</h1>
        <p className="mt-1 text-sm !text-white/80">{branding().name}</p>
      </div>
      {erro ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {erro}
        </p>
      ) : null}
      {!pedidoValido ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          Abra esta tela a partir do ChatGPT. O endereço da porta é o que termina em /api/mcp. O login acontece aqui.
        </p>
      ) : !user ? (
        <>
          <p className="text-sm text-[var(--color-text-muted)]">
            Entre com o mesmo e-mail e a mesma senha desta instalação. O ChatGPT só lê a empresa de quem entrar.
          </p>
          <LoginForm next={next} />
        </>
      ) : !pode ? (
        <p className="text-sm" role="alert">
          {ERROS.papel}
        </p>
      ) : (
        <form action={autorizarChatGpt} className="space-y-4" data-tutorial="mcp-permitir-tela">
          <p className="text-sm text-[var(--color-text-muted)]">
            O ChatGPT vai ler a operação de {org?.name}. Não manda mensagem e não move o funil.
          </p>
          <input type="hidden" name="redirect_uri" value={redirectUri} />
          <input type="hidden" name="client_id" value={clientId} />
          <input type="hidden" name="code_challenge" value={challenge} />
          <input type="hidden" name="code_challenge_method" value={method} />
          <input type="hidden" name="state" value={state} />
          <Button type="submit" className="w-full" data-tutorial="mcp-permitir">
            Permitir leitura
          </Button>
        </form>
      )}
    </div>
  );
}

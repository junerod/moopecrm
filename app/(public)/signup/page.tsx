import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SignupForm } from "@/components/auth/SignupForm";
import { verifyInviteToken } from "@/lib/auth/invite-token";

export const metadata = { title: "Criar conta" };

/**
 * Só existe para quem foi convidado. Sem `?invite=` a página vai para
 * `/comercial` — não há cadastro aberto nem plano gratuito.
 *
 * O token só é lido aqui para MONTAR a tela (esconder o nome da empresa, travar
 * o e-mail). Quem decide o que ele vale é o servidor: com convite válido a
 * conta já nasce confirmada e vai ao aceite — o clique no convite já prova o
 * e-mail.
 */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { invite } = await searchParams;
  if (!invite) redirect("/comercial");

  const payload = verifyInviteToken(invite);
  const convite = payload ? { token: invite, email: payload.email } : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4">
          <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
            <span>Criar conta</span>
            <AjudaPadrao id="criarConta" />
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {convite
            ? "Crie sua senha para entrar na empresa que te convidou"
            : "Este convite não abre mais uma conta"}
        </p>
      </div>

      {!convite && (
        <p
          role="alert"
          className="rounded-md border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm dark:border-amber-500/30 dark:bg-amber-950/20"
        >
          Esse convite expirou ou não é mais válido. Peça um novo a quem te convidou. Não há
          cadastro aberto por aqui.
        </p>
      )}

      {convite ? <SignupForm convite={convite} /> : null}

      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </div>
  );
}

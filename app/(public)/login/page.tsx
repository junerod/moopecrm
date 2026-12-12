import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import Link from "next/link";

import { LoginForm } from "@/components/auth/LoginForm";
import { branding } from "@/lib/branding";
import { verifyInviteToken } from "@/lib/auth/invite-token";
import { tokenDeConviteNoNext } from "@/lib/auth/token-de-convite-no-next";

export const metadata = { title: "Entrar" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; error?: string }>;
}) {
  const { next, reset, error } = await searchParams;
  const tokenConvite = tokenDeConviteNoNext(next);
  const convite = tokenConvite ? verifyInviteToken(tokenConvite) : null;
  const signupHref = tokenConvite
    ? `/signup?invite=${encodeURIComponent(tokenConvite)}`
    : "/signup";
  return (
    <div className="space-y-6">
      <div className="-mx-6 -mt-7 mb-2 bg-[#0b1f3a] px-6 py-4 text-center">
        <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
          <span>Entrar</span>
          <AjudaPadrao id="entrar" />
        </h1>
        <p className="mt-1 text-sm !text-white/80">{branding().name}</p>
      </div>
      {reset === "success" && (
        <div
          className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm"
          role="status"
        >
          Senha redefinida com sucesso. Entre com a nova senha.
        </div>
      )}
      {error === "link_invalido" && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          Link inválido ou expirado. Peça um novo em Recuperar senha.
        </div>
      )}
      {/*
        Os dois avisos abaixo chegaram por frentes diferentes e falam de erros
        diferentes — o merge os pôs no mesmo lugar, e ficar com um só apagaria um
        diagnóstico inteiro da tela de login.
      */}
      {error === "convite_invalido" && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          Sua conta foi confirmada, mas o convite não vale mais — ele expirou ou
          foi emitido para outro e-mail. Peça um novo a quem te convidou. Não
          criamos uma empresa nova para você, porque não era isso que você
          estava fazendo.
        </div>
      )}
      {error === "template_padrao" && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          Este link veio do modelo de e-mail padrão do Supabase, que não fecha o
          acesso nesta instalação — pedir outro link não resolve. Quem administra
          o sistema precisa configurar os e-mails de acesso (
          <code>marca-emails.sh</code>, no kit de instalação).
        </div>
      )}
      {error === "provisionamento" && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          Sua conta foi confirmada, mas houve um erro ao preparar seu ambiente.
          Tente entrar novamente em instantes.
        </div>
      )}
      {convite ? (
        <div
          className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm"
          role="status"
        >
          Você foi convidado para entrar com <strong>{convite.email}</strong>. Se ainda
          não criou senha, use Criar conta — o login só abre depois. O time não tem
          limite de pessoas.
        </div>
      ) : null}
      <LoginForm next={next} emailInicial={convite?.email} veioDeConvite={Boolean(convite)} />
      <div className="space-y-2 text-center text-sm">
        <p>
          <Link
            href="/login/forgot"
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Esqueci minha senha
          </Link>
        </p>
        {convite ? (
          <p className="text-muted-foreground">
            Ainda não criei senha?{" "}
            <Link
              href={signupHref}
              className="font-medium text-foreground underline underline-offset-4"
            >
              Criar conta
            </Link>
          </p>
        ) : (
          <p>
            <Link
              href="/comercial"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Não tem conta?
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

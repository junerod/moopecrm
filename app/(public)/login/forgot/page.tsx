import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata = { title: "Recuperar senha" };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4">
          <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
            <span>Recuperar senha</span>
            <AjudaPadrao id="senha" />
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Informe seu e-mail e enviaremos um link de redefinição
        </p>
      </div>
      <ForgotPasswordForm />
      <p className="text-center text-sm text-muted-foreground">
        Lembrou a senha?{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </div>
  );
}

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata = { title: "Nova senha" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ primeiro?: string }>;
}) {
  const { primeiro } = await searchParams;
  const inicial = primeiro === "1";
  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4">
          <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
            <span>{inicial ? "Troque a senha inicial" : "Definir nova senha"}</span>
            <AjudaPadrao id={inicial ? "primeiroAcesso" : "senha"} />
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {inicial
            ? "Essa senha vale só para o primeiro acesso. Escolha outra com pelo menos 8 caracteres."
            : "Escolha uma nova senha para sua conta"}
        </p>
      </div>
      <ResetPasswordForm />
    </div>
  );
}

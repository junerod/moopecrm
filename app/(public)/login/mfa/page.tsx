import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { MfaForm } from "@/components/auth/MfaForm";

export const metadata = { title: "Verificação em duas etapas" };

export default async function MfaChallengePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: factorsData } = await supabase.auth.mfa.listFactors();
  const hasVerified = !!factorsData?.totp?.some((f) => f.status === "verified");
  if (!hasVerified) redirect("/app/inbox");

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4">
          <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
            <span>Verificação em duas etapas</span>
            <AjudaPadrao id="verificacao" />
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Digite o código de 6 dígitos do seu autenticador.
        </p>
      </div>
      <MfaForm next={next} />
    </div>
  );
}

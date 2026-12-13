import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import Link from "next/link";

import { RecoveryForm } from "@/components/auth/RecoveryForm";

export const metadata = { title: "Recuperar acesso" };

export default async function RecoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="-mx-6 -mt-7 mb-2 bg-[var(--faixa)] px-6 py-4">
          <h1 className="flex items-center justify-center gap-2 text-xl font-semibold !text-white">
            <span>Recuperar acesso</span>
            <AjudaPadrao id="senha" />
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Use um código de recuperação para reconfigurar sua autenticação em duas etapas.
        </p>
      </div>
      <RecoveryForm next={next} />
      <div className="text-center text-sm">
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          className="text-muted-foreground underline-offset-4 hover:underline"
        >
          Voltar ao login
        </Link>
      </div>
    </div>
  );
}

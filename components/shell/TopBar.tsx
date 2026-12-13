"use client";
import { Suspense } from "react";
import { AlertsBell } from "./AlertsBell";
import { MobileSidebar } from "./MobileSidebar";
import { TenantSwitcher } from "./TenantSwitcher";
import { UserMenu } from "./UserMenu";
import { SearchTrigger } from "./SearchTrigger";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useMarcaDaInstalacao } from "@/lib/branding/contexto";

/**
 * No celular o menu lateral está fechado, então a marca que vive nele
 * some de todas as telas. Aqui ela fica ao lado das três barrinhas.
 * No desktop o menu já mostra a marca, e esta cópia não aparece.
 */
function MarcaNoCelular() {
  const { activeOrg } = useAuth();
  const brand = useMarcaDaInstalacao();
  const nome = activeOrg?.marca?.nome ?? brand.name;
  const logo = activeOrg?.marca?.logoUrl || brand.logoUrl;

  return (
    <div data-testid="marca-no-celular" className="flex min-w-0 items-center md:hidden">
      {logo ? (
        // Mesma razão do menu: a URL vem de quem hospeda, e next/image
        // exigiria allowlist de domínio fechada no build.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt={nome} className="h-7 w-auto max-w-[7.5rem] object-contain" />
      ) : (
        <span className="max-w-[7.5rem] truncate text-sm font-semibold tracking-tight text-[var(--color-text)]">
          {nome}
        </span>
      )}
    </div>
  );
}

export function TopBar() {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-1.5 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2 backdrop-blur md:gap-4 md:px-6">
      <div className="flex min-w-0 items-center gap-1">
        <Suspense fallback={null}>
          <MobileSidebar />
        </Suspense>
        <MarcaNoCelular />
        <TenantSwitcher />
      </div>
      <div className="flex shrink-0 items-center md:min-w-0 md:flex-1 md:justify-center">
        <SearchTrigger />
      </div>
      <div className="flex shrink-0 items-center gap-0.5 md:gap-2">
        <ThemeToggle />
        <AlertsBell />
        <UserMenu />
      </div>
    </header>
  );
}

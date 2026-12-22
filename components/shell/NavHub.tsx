import type { ReactNode } from "react";
import Link from "next/link";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { Card } from "@/components/ui/card";
import type { RetratoDeAcesso } from "@/lib/auth/acesso";
import type { Role } from "@/lib/auth/types";
import { hubSections, type NavGroupId } from "@/lib/navigation/registry";

interface NavHubProps {
  group: NavGroupId;
  isPlatformAdmin: boolean;
  role: Role | null;
  concessoes?: readonly string[];
  acesso?: RetratoDeAcesso | null;
  title: string;
  subtitle: string;
  children?: ReactNode;
  /** `lista` é a página de IA: uma linha por tela, não uma grade de atalhos. */
  apresentacao?: "grade" | "lista";
}

/**
 * Vitrine de um grupo do registro de navegação.
 *
 * O sidebar carrega o uso diário; o hub carrega o inventário — todas as telas
 * do grupo, cada uma com a frase que explica para que serve. Era isso que
 * faltava: telas como Conhecimento e Credenciais existiam só como aba dentro de
 * `/app/ai`, invisíveis para quem ainda não estava lá.
 *
 * As seções vêm do campo `section` do registro e são a JORNADA de quem usa o
 * grupo (montar → ensinar → acompanhar), não uma taxonomia técnica. Reordenar a
 * jornada é reordenar o array do registro.
 */
/**
 * `aria-labelledby` separa múltiplos ids por ESPAÇO — então um id com espaço
 * ("hub-ia-Ensinar o agente") vira três referências quebradas e a seção fica sem
 * rótulo acessível. O slug é o que mantém a região anunciável.
 */
function slug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function NavHub({
  group,
  isPlatformAdmin,
  role,
  concessoes,
  acesso,
  title,
  subtitle,
  children,
  apresentacao = "grade",
}: NavHubProps) {
  const secoes = hubSections(group, isPlatformAdmin, role, concessoes, acesso);
  const lista = apresentacao === "lista";

  return (
    <div className="flex h-full flex-col gap-8 bg-[var(--color-bg)] p-4 sm:p-6">
      {lista ? (
        <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-[var(--faixa)] px-4 py-4 ring-1 ring-white/15 sm:px-5">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight !text-white sm:text-2xl">{title}</h1>
            {subtitle ? <p className="mt-1 max-w-2xl text-sm !text-white/80">{subtitle}</p> : null}
          </div>
          <AjudaDaTela
            tom="faixa"
            testid="ajuda-hub-ia"
            titulo="Por onde começar"
            texto="Esta página lista o que a inteligência faz. Cada linha abre uma tela. O estado de ligado, pausado ou com erro fica na lista de assistentes e de bots, não aqui."
            passos={[
              "Assistentes é quem responde a conversa.",
              "Bots é o menu de 1, 2, 3 no WhatsApp.",
              "Conhecimento é o que ele pode consultar.",
              "Execuções mostra o que aconteceu agora.",
            ]}
            capitulo="hub-ia"
          />
        </header>
      ) : (
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </header>
      )}

      {secoes.map(({ section, items }) => (
        <section key={section} aria-labelledby={`hub-${group}-${slug(section)}`} className="space-y-3">
          <h2
            id={`hub-${group}-${slug(section)}`}
            className="text-xs font-medium uppercase tracking-wider text-muted-foreground/70"
          >
            {section}
          </h2>
          <div className={lista ? "flex flex-col gap-2" : "grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"}>
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} prefetch={false} className="block">
                  <Card
                    className={
                      lista
                        ? "flex h-full items-center gap-3 bg-[var(--color-surface)] p-4 text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
                        : "flex h-full gap-3 p-4 transition-colors hover:border-border-strong"
                    }
                  >
                    <Icon size={20} weight="regular" aria-hidden className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[var(--color-text)]">{item.label}</h3>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">{item.description}</p>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {children}
    </div>
  );
}

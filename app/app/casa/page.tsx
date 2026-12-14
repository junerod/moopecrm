import Link from "next/link";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { Storefront, Tag, Users, PuzzlePiece } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";

const PORTAS = [
  {
    href: "/app/contacts",
    titulo: "Clientes",
    texto: "Quem já está na operação, com ficha, endereço e proposta. Dá para buscar, qualificar e alterar.",
    icon: Users,
    tom: "teal" as const,
  },
  {
    href: "/app/catalogo",
    titulo: "Produtos e serviços",
    texto: "Nome, descrição, foto e valor, ou sob consulta. A IA e a automação leem daqui quando o módulo está ligado.",
    icon: Tag,
    tom: "blue" as const,
  },
  {
    href: "/app/settings/modulos",
    titulo: "Módulos",
    texto: "O catálogo nasce desligado. Um administrador liga. Cobrança por boleto ou PIX ainda não emite.",
    icon: PuzzlePiece,
    tom: "amber" as const,
  },
];

export default function CasaPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <PageHeader
        icon={<AppIcon icon={Storefront} tone="teal" size="lg" />}
        titulo="Clientes e oferta"
        descricao="Onde a equipe encontra as pessoas e o que a empresa vende. Nada aqui sai sozinho para o cliente."
      />
      <div className="grid gap-3">
        {PORTAS.map((porta) => (
          <Link key={porta.href} href={porta.href} className="block">
            <AppCard hover testid={`porta-${porta.href.split("/").pop()}`}>
              <div className="flex items-start gap-3">
                <AppIcon icon={porta.icon} tone={porta.tom} />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">{porta.titulo}</h2>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">{porta.texto}</p>
                </div>
              </div>
            </AppCard>
          </Link>
        ))}
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";

import { capituloPorId } from "@/lib/manual/conteudo";

import { PaginaDoCapitulo } from "../_client";

export const dynamic = "force-dynamic";

export default async function CapituloPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!capituloPorId(id)) notFound();
  return <PaginaDoCapitulo id={id} />;
}

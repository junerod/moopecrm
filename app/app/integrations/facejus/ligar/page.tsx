import { LigarEscritorio } from "./_client";

export const dynamic = "force-dynamic";

export default async function LigarEscritorioPage({
  searchParams,
}: {
  searchParams: Promise<{ volta?: string; escritorio?: string; state?: string }>;
}) {
  const params = await searchParams;
  return (
    <LigarEscritorio
      volta={params.volta ?? ""}
      escritorio={params.escritorio ?? ""}
      state={params.state ?? ""}
    />
  );
}

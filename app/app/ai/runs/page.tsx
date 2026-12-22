import { redirect } from "next/navigation";

import { exigeVerModulo } from "@/lib/auth/abrir-tela";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";

import { ExecucoesDeIa } from "./_components/ExecucoesDeIa";

export const dynamic = "force-dynamic";

/**
 * O que a IA fez — e por que falhou quando falhou.
 *
 * A tela de Uso responde "quanto gastei". Esta responde outra pergunta, que não
 * tinha lugar nenhum: "o agente parou de responder, o que aconteceu?". Até a
 * migration 0128 ela seria impossível de construir com honestidade, porque
 * `llm_calls` só registrava sucesso — a tabela ficava vazia exatamente no caso
 * que precisava de explicação.
 */
export default async function ExecucoesPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  void user;
  if (!activeOrg) redirect("/app");
  await exigeVerModulo("analise", "manager");

  return <ExecucoesDeIa />;
}

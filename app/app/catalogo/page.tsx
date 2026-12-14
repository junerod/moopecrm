import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";

import { CatalogoClient } from "./_client";

export const dynamic = "force-dynamic";

export default async function CatalogoPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/login");
  const podeEditar = ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent;
  return <CatalogoClient podeEditar={podeEditar} />;
}

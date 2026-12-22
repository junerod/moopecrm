import Link from "next/link";
import { redirect } from "next/navigation";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { PlugsConnected } from "@/lib/ui/icons";

import { McpClient } from "./_components/McpClient";

export const dynamic = "force-dynamic";

export default async function McpPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <div data-tutorial="mcp-hero">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="conectar" />}
        icon={<AppIcon icon={PlugsConnected} tone="teal" size="lg" />}
        titulo="MCP"
        descricao="O endereço e a chave para o ChatGPT e o Claude lerem esta empresa. O WhatsApp continua em Conexões."
      />
      </div>
      <p className="text-sm text-[var(--color-text-muted)]">
        Quem pergunta aqui dentro, sem chave, usa{" "}
        <Link href="/app/analise" className="underline">
          Análise
        </Link>
        .
      </p>
      <McpClient />
    </div>
  );
}

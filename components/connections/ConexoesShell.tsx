"use client";
import { useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { CanalDirectClient } from "./CanalDirectClient";
import { GuiaDaApiMeta } from "./GuiaDaApiMeta";
import { CanalHospedadoClient } from "./CanalHospedadoClient";
import { CanalOficialClient } from "./CanalOficialClient";
import { CanalParceiroClient } from "./CanalParceiroClient";
import { ConnectionsClient } from "./ConnectionsClient";
import { TemplatesClient } from "./TemplatesClient";
import { TemplatesParceiroClient } from "./TemplatesParceiroClient";

/**
 * Conexões — TODOS os canais em um lugar só.
 *
 * ─── Por que isto existe ────────────────────────────────────────────────────
 * Conectar o número por QR ficava aqui; conectar o número OFICIAL ficava em
 * Configurações; os templates, que só existem por causa do canal oficial, ficavam
 * numa terceira tela. Três lugares para uma coisa só — e o usuário precisava saber
 * de antemão que a resposta para "conectar meu WhatsApp" dependia de QUAL WhatsApp.
 *
 * A pergunta que a tela responde é "por onde meu negócio fala com o cliente". A
 * resposta é uma lista de canais, não um mapa do nosso código: quem instala não
 * sabe (nem deve saber) que um passa por QR e o outro por credencial da Meta.
 *
 * Templates entram como sub-aba do canal oficial, e não como item de topo, porque
 * eles NÃO existem fora dele: num canal por QR não há template a aprovar. Promovê-los
 * a item de primeiro nível sugeriria uma escolha que não existe.
 *
 * ─── A aba vive na URL ──────────────────────────────────────────────────────
 * `?aba=` e `?sub=` em vez de estado só em memória: as rotas antigas
 * (`/app/settings/canal-oficial`, `/app/settings/templates`) redirecionam para cá
 * apontando a aba certa, e um link colado no chat abre onde deveria. Aba que só
 * existe em `useState` transforma todo link salvo em "abre e procura de novo".
 */
export function ConexoesShell({ wahaConfigured }: { wahaConfigured: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const abaParam = params.get("aba");
  const aba =
    abaParam === "oficial"
      ? "oficial"
      : abaParam === "parceiro"
        ? "parceiro"
        : abaParam === "hospedado"
          ? "hospedado"
          : abaParam === "direct" || abaParam === "instagram"
            ? "direct"
            : "numeros";
  const sub = params.get("sub") === "templates" ? "templates" : "conexao";

  const irPara = (proximaAba: string, proximaSub?: string): void => {
    const q = new URLSearchParams();
    if (proximaAba !== "numeros") q.set("aba", proximaAba);
    if (proximaSub && proximaSub !== "conexao") q.set("sub", proximaSub);
    const qs = q.toString();
    // `scroll: false`: trocar de aba não é navegar para outra página; jogar o
    // usuário para o topo a cada clique faz a tela parecer que recarregou.
    router.replace(qs ? `/app/connections?${qs}` : "/app/connections", { scroll: false });
  };

  return (
    <Tabs value={aba} onValueChange={(v) => irPara(v, sub)} className="flex flex-col gap-4">
      <TabsList className="!grid !h-auto !w-full !max-w-none !grid-cols-2 !gap-2 !overflow-visible !rounded-none !bg-transparent !p-0 lg:!grid-cols-5">
        {PORTAS.map((porta) => (
          <TabsTrigger
            key={porta.value}
            value={porta.value}
            className={`!h-auto !w-full !flex-col !items-start !justify-start !gap-1 !whitespace-normal !rounded-xl !border !border-[var(--color-border)] !bg-[var(--color-surface)] !px-3 !py-3 !text-left !font-semibold !text-[var(--color-text)] !shadow-none data-[state=active]:!border-2 ${porta.borda}`}
          >
            <span aria-hidden="true" className="mb-1 block h-2 w-2 rounded-full" style={{ background: porta.ponto }} />
            <span>{porta.nome}</span>
            <span className="text-xs font-normal text-[var(--color-text-muted)]">{porta.linha}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="numeros" className="mt-0">
        <ConnectionsClient wahaConfigured={wahaConfigured} />
      </TabsContent>

      <TabsContent value="parceiro" className="mt-0">
        {/* Sub-abas como no canal oficial, e pelo mesmo motivo: conectar e
            gerenciar definições são tarefas diferentes, e empilhá-las numa tela
            só faz a segunda sumir abaixo da dobra. O rótulo diz "do parceiro"
            para não colidir com "Templates" da barra lateral, que significa
            OUTRA coisa (respostas rápidas do atendente). */}
        <Tabs value={sub} onValueChange={(v) => irPara("parceiro", v)} className="flex flex-col gap-4">
          <TabsList>
            <TabsTrigger value="conexao">Conexão</TabsTrigger>
            <TabsTrigger value="templates">Modelos do parceiro</TabsTrigger>
          </TabsList>
          <TabsContent value="conexao" className="mt-0">
            <CanalParceiroClient />
          </TabsContent>
          <TabsContent value="templates" className="mt-0">
            <TemplatesParceiroClient />
          </TabsContent>
        </Tabs>
      </TabsContent>

      <TabsContent value="hospedado" className="mt-0">
        <CanalHospedadoClient />
      </TabsContent>

      <TabsContent value="direct" className="mt-0">
        <CanalDirectClient />
      </TabsContent>

      <TabsContent value="oficial" className="mt-0">
        <Tabs value={sub} onValueChange={(v) => irPara("oficial", v)} className="flex flex-col gap-4">
          <TabsList>
            <TabsTrigger value="conexao">Conexão</TabsTrigger>
            {/* "Templates da Meta", não "Templates": a barra lateral já tem um item
                com esse nome que significa OUTRA coisa — respostas rápidas salvas
                pelo atendente (`/app/templates`). Dois conceitos com o mesmo rótulo
                fazem o operador clicar no errado e concluir que a tela está quebrada.
                A colisão é anterior a esta mudança; o que dá para fazer aqui é não
                agravá-la. */}
            <TabsTrigger value="templates">Templates da Meta</TabsTrigger>
          </TabsList>
          <TabsContent value="conexao" className="mt-0">
            <CanalOficialClient />
          </TabsContent>
          <TabsContent value="templates" className="mt-0">
            <TemplatesClient />
          </TabsContent>
        </Tabs>
      </TabsContent>
      <GuiaDaApiMeta />
    </Tabs>
  );
}

const PORTAS = [
  {
    value: "numeros",
    nome: "Números por QR",
    linha: "Lê o código no celular",
    ponto: "#0f766e",
    borda: "data-[state=active]:!border-[#0f766e]",
  },
  {
    value: "oficial",
    nome: "API Oficial (Meta)",
    linha: "Conta na Meta, com cobrança",
    ponto: "#1677ff",
    borda: "data-[state=active]:!border-[#1677ff]",
  },
  {
    value: "parceiro",
    nome: "Provedor parceiro",
    linha: "A chave que o parceiro entregou",
    ponto: "#b45309",
    borda: "data-[state=active]:!border-[#b45309]",
  },
  {
    value: "hospedado",
    nome: "API de mensagens",
    linha: "Outro número oficial",
    ponto: "#0e7490",
    borda: "data-[state=active]:!border-[#0e7490]",
  },
  {
    value: "direct",
    nome: "Instagram",
    linha: "O Direct da empresa",
    ponto: "#6d28d9",
    borda: "data-[state=active]:!border-[#6d28d9]",
  },
] as const;

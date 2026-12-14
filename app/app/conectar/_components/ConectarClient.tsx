"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { Button } from "@/components/ui/button";
import { useApiTokens, useCreateApiToken } from "@/hooks/team/useApiTokens";
import { copyToClipboard } from "@/lib/clipboard";
import {
  blocoDoCursor,
  CAMINHO_MCP,
  ESCOPOS_DE_LEITURA,
  MARCADOR_DA_CHAVE,
  NOME_DA_CHAVE_DE_LEITURA,
  textoDoRecado,
  urlDoMcp,
} from "@/lib/mcp/conexao";
import { ChartLineUp, Check, Copy, Key, PlugsConnected } from "@/lib/ui/icons";

function useOrigem(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

async function copiar(texto: string, sucesso: string) {
  const ok = await copyToClipboard(texto);
  if (ok) toast.success(sucesso);
  else toast.error("Não foi possível copiar. Selecione o texto.");
}

export function ConectarClient() {
  const origem = useOrigem();
  const url = origem ? urlDoMcp(origem) : CAMINHO_MCP;
  const criar = useCreateApiToken();
  const tokens = useApiTokens();
  const [chave, setChave] = useState<string | null>(null);

  const bloco = blocoDoCursor(url, chave ?? MARCADOR_DA_CHAVE);
  const recado = textoDoRecado(url);

  const leituras = (tokens.data?.data ?? []).filter(
    (t) => !t.revoked_at && (t.scopes ?? []).includes("mcp:read"),
  );
  const ultimoUso = leituras
    .map((t) => t.last_used_at)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);

  async function criarChave() {
    try {
      const res = await criar.mutateAsync({
        name: NOME_DA_CHAVE_DE_LEITURA,
        scopes: [...ESCOPOS_DE_LEITURA],
      });
      setChave(res.data.plaintext);
      toast.success("Chave criada. Copie agora — ela não volta a aparecer.");
    } catch {
      /* showApiError já avisou */
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4" data-testid="mcp-conexao">
      <ol className="flex flex-col gap-3">
        <Passo
          numero="1"
          titulo="Copie o endereço deste site"
          texto="Cada instalação tem o seu. O botão copia o endereço completo, com https."
        >
          <code
            data-testid="mcp-endereco"
            className="block break-all rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 font-mono text-[13px] leading-relaxed"
          >
            {url}
          </code>
          <Button type="button" variant="secondary" onClick={() => void copiar(url, "Endereço copiado.")}>
            <Copy />
            Copiar endereço
          </Button>
        </Passo>

        <Passo
          numero="2"
          titulo="Crie a chave de leitura"
          texto="Ela aparece uma vez. Só lê a operação: conversas, funil, agenda e equipe. Mandar mensagem e mover o funil pedem outra chave, em Tokens de API."
        >
          <p className="text-[13px] text-[var(--color-text-muted)]" data-testid="mcp-ultimo-uso">
            {ultimoUso
              ? `A última leitura de fora foi em ${new Date(ultimoUso).toLocaleString("pt-BR")}.`
              : "Nenhuma chave de leitura foi usada ainda. O último uso muda quando o Cursor pergunta de verdade."}
          </p>
          {chave ? (
            <div
              data-testid="mcp-chave"
              className="flex flex-col gap-3 rounded-lg border border-[var(--color-warning-fg)] bg-[var(--color-warning-bg)] px-3 py-3"
            >
              <p className="text-[13px] font-medium text-[var(--color-warning-fg)]">
                Guarde agora. Fechar esta tela esconde a chave para sempre.
              </p>
              <code className="block break-all font-mono text-[13px]">{chave}</code>
              <Button type="button" onClick={() => void copiar(chave, "Chave copiada.")}>
                <Copy />
                Copiar chave
              </Button>
            </div>
          ) : null}
          <Button type="button" data-testid="mcp-criar-chave" disabled={criar.isPending} onClick={() => void criarChave()}>
            <Key />
            {chave ? "Criar outra chave" : "Criar chave de leitura"}
          </Button>
        </Passo>

        <Passo
          numero="3"
          titulo="Cole no Cursor"
          texto="Configurações, MCP, e cole o bloco. Se a chave ainda não foi criada nesta visita, o bloco traz um marcador no lugar dela."
        >
          <pre
            data-testid="mcp-bloco-cursor"
            className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 font-mono text-[12px] leading-relaxed"
          >
            {bloco}
          </pre>
          <Button type="button" variant="secondary" onClick={() => void copiar(bloco, "Bloco do Cursor copiado.")}>
            <Copy />
            Copiar bloco
          </Button>
        </Passo>
      </ol>

      <div className="grid gap-3 sm:grid-cols-2">
        <AppCard>
          <div className="mb-2 flex items-center gap-2">
            <AppIcon icon={PlugsConnected} tone="teal" size="sm" />
            <h2 className="text-[14px] font-medium">Cursor</h2>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
            O programa da pessoa cola o bloco. A primeira pergunta faz o último uso sair de Nunca, em Tokens de API.
          </p>
        </AppCard>
        <AppCard>
          <div className="mb-2 flex items-center gap-2">
            <AppIcon icon={ChartLineUp} tone="indigo" size="sm" />
            <h2 className="text-[14px] font-medium">ChatGPT</h2>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
            No diretório, a pessoa entra com a conta dela. A chave desta tela fica no Cursor e em qualquer programa que aceite o endereço mais o cabeçalho Authorization: Bearer.
          </p>
        </AppCard>
      </div>

      <AppCard testid="mcp-recado">
        <div className="mb-2 flex items-center gap-2">
          <AppIcon icon={Check} tone="green" size="sm" />
          <h2 className="text-[14px] font-medium">Recado para o cliente</h2>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
          Mande por WhatsApp ou e-mail. O texto leva o endereço e o caminho. A chave fica de fora.
        </p>
        <pre className="whitespace-pre-wrap rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 font-sans text-[13px] leading-relaxed">
          {recado}
        </pre>
        <div className="mt-3">
          <Button type="button" data-testid="mcp-copiar-recado" onClick={() => void copiar(recado, "Recado copiado.")}>
            <Copy />
            Copiar recado
          </Button>
        </div>
      </AppCard>

      <p className="text-[13px] text-[var(--color-text-muted)]">
        <Link href="/app/settings/api-tokens" className="underline">
          Tokens de API
        </Link>
        {" "}mostra o último uso e revoga uma chave.{" "}
        <Link href="/app/analise" className="underline">
          Análise
        </Link>
        {" "}é a conversa aqui dentro, sem esta chave.
      </p>
    </div>
  );
}

function Passo({
  numero,
  titulo,
  texto,
  children,
}: {
  numero: string;
  titulo: string;
  texto: string;
  children: ReactNode;
}) {
  return (
    <li>
      <AppCard>
        <div className="flex gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--moope-primary-bg)] font-mono text-[13px] font-medium text-[var(--moope-primary)]">
            {numero}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <h2 className="text-[15px] font-medium">{titulo}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--color-text-muted)]">{texto}</p>
            </div>
            {children}
          </div>
        </div>
      </AppCard>
    </li>
  );
}

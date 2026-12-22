"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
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
  linhaDoCabecalho,
  MARCADOR_DA_CHAVE,
  NOME_DA_CHAVE_DE_LEITURA,
  passosDoChatGpt,
  passosDoClaude,
  PERGUNTAS_DO_MCP,
  textoDoRecado,
  urlDoMcp,
} from "@/lib/mcp/conexao";
import { ChatsCircle, Check, Copy, Key, ShieldCheck, Sparkle } from "@/lib/ui/icons";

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

const FATOS = [
  {
    titulo: "Não é o WhatsApp",
    texto: "O número, o QR e o Instagram ficam em Conexões. Esta porta só entrega o endereço e a chave de leitura.",
  },
  {
    titulo: "Só esta empresa",
    texto: "A chave lê conversas, funil, agenda e equipe desta instalação. Não manda mensagem e não move o funil.",
  },
  {
    titulo: "A chave aparece uma vez",
    texto: "Quem administra cria aqui. Fechar a tela esconde a chave. Tokens de API mostra se ela já foi usada.",
  },
] as const;

export function McpClient() {
  const origem = useOrigem();
  const url = origem ? urlDoMcp(origem) : CAMINHO_MCP;
  const criar = useCreateApiToken();
  const tokens = useApiTokens();
  const [chave, setChave] = useState<string | null>(null);

  const bloco = blocoDoCursor(url, chave ?? MARCADOR_DA_CHAVE);
  const cabecalho = linhaDoCabecalho(chave ?? MARCADOR_DA_CHAVE);
  const recado = textoDoRecado(url);
  const passosGpt = passosDoChatGpt();
  const passosClaude = passosDoClaude();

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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4" data-testid="mcp-conexao">
      <div className="grid gap-3 sm:grid-cols-3" data-tutorial="mcp-fatos">
        {FATOS.map((fato) => (
          <AppCard key={fato.titulo}>
            <h2 className="text-[14px] font-medium">{fato.titulo}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--color-text-muted)]">{fato.texto}</p>
          </AppCard>
        ))}
      </div>

      <AppCard>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
          Endereço
        </p>
        <code
          data-testid="mcp-endereco"
          data-tutorial="mcp-endereco"
          className="mt-2 block break-all rounded-xl bg-[var(--color-text)] px-4 py-3 font-mono text-[13px] leading-relaxed text-[var(--color-bg)]"
        >
          {url}
        </code>
        <div className="mt-3">
          <Button type="button" variant="secondary" onClick={() => void copiar(url, "Endereço copiado.")}>
            <Copy />
            Copiar endereço
          </Button>
        </div>
      </AppCard>

      <AppCard>
        <div className="mb-2 flex items-center gap-2" data-tutorial="mcp-chave">
          <AppIcon icon={Key} tone="teal" size="sm" />
          <h2 className="text-[15px] font-medium">Chave de leitura</h2>
        </div>
        <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]" data-testid="mcp-ultimo-uso">
          {ultimoUso
            ? `A última leitura de fora foi em ${new Date(ultimoUso).toLocaleString("pt-BR")}.`
            : "Nenhuma chave de leitura foi usada ainda. O último uso muda quando o ChatGPT, o Claude ou o Cursor pergunta de verdade."}
        </p>
        {chave ? (
          <div
            data-testid="mcp-chave"
            className="mt-3 flex flex-col gap-3 rounded-lg border border-[var(--color-warning-fg)] bg-[var(--color-warning-bg)] px-3 py-3"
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
        <div className="mt-3">
          <Button type="button" data-testid="mcp-criar-chave" disabled={criar.isPending} onClick={() => void criarChave()}>
            <Key />
            {chave ? "Criar outra chave" : "Criar chave de leitura"}
          </Button>
        </div>
      </AppCard>

      <div className="grid gap-3 lg:grid-cols-2">
        <ListaDePassos
          icone={ChatsCircle}
          tom="indigo"
          titulo="ChatGPT"
          marca="gpt"
          intro="OAuth. Registro dinâmico, ou o ID crm com segredo vazio. O login é o desta instalação."
          passos={passosGpt}
        />
        <ListaDePassos
          icone={Sparkle}
          tom="teal"
          titulo="Claude"
          intro="O aplicativo e o Cursor usam o bloco. No site, cole o endereço e o cabeçalho."
          passos={passosClaude}
        />
      </div>

      <AppCard>
        <div className="mb-2 flex items-center gap-2">
          <AppIcon icon={ShieldCheck} tone="green" size="sm" />
          <h2 className="text-[15px] font-medium">Cabeçalho e bloco</h2>
        </div>
        <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
          A linha e o bloco são para o Claude e o Cursor. O ChatGPT não tem campo de cabeçalho.
          Sem a chave criada nesta visita, os dois trazem um marcador no lugar dela.
        </p>
        <code className="mt-3 block break-all rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 font-mono text-[13px]">
          {cabecalho}
        </code>
        <pre
          data-testid="mcp-bloco-cursor"
          className="mt-3 overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 font-mono text-[12px] leading-relaxed"
        >
          {bloco}
        </pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void copiar(cabecalho, "Cabeçalho copiado.")}>
            <Copy />
            Copiar cabeçalho
          </Button>
          <Button type="button" variant="secondary" onClick={() => void copiar(bloco, "Bloco copiado.")}>
            <Copy />
            Copiar bloco
          </Button>
        </div>
      </AppCard>

      <AppCard>
        <div data-tutorial="mcp-perguntas">
        <h2 className="text-[15px] font-medium">O que dá para perguntar</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
          A chave desta tela lê a operação. Mandar WhatsApp e mover o funil pedem outra chave, em Tokens de API.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {PERGUNTAS_DO_MCP.map((pergunta) => (
            <li
              key={pergunta}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[13px] leading-relaxed"
            >
              {pergunta}
            </li>
          ))}
        </ul>
        </div>
      </AppCard>

      <AppCard testid="mcp-recado">
        <div className="mb-2 flex items-center gap-2">
          <AppIcon icon={Check} tone="green" size="sm" />
          <h2 className="text-[14px] font-medium">Recado para explicar</h2>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
          Mande por WhatsApp ou e-mail. O texto leva o endereço e o caminho em Configurações. A chave fica de fora.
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
        <Link href="/app/connections" className="underline">
          Conexões
        </Link>
        {" "}é onde o WhatsApp entra.
      </p>
    </div>
  );
}

function ListaDePassos({
  icone,
  tom,
  titulo,
  intro,
  passos,
  marca,
}: {
  icone: typeof ChatsCircle;
  tom: "indigo" | "teal";
  titulo: string;
  intro: string;
  passos: { titulo: string; partes: string[] }[];
  marca?: string;
}) {
  return (
    <AppCard>
      <div className="mb-1 flex items-center gap-2" data-tutorial={marca ? `mcp-card-${marca}` : undefined}>
        <AppIcon icon={icone} tone={tom} size="sm" />
        <h2 className="text-[15px] font-medium">{titulo}</h2>
      </div>
      <p className="mb-3 text-[13px] leading-relaxed text-[var(--color-text-muted)]">{intro}</p>
      <ol className="flex flex-col gap-3">
        {passos.map((passo, i) => (
          <li key={passo.titulo} className="flex gap-3" data-tutorial={marca ? `mcp-passo-${marca}-${i + 1}` : undefined}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--moope-primary-bg)] font-mono text-[12px] font-medium text-[var(--moope-primary)]">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-medium">{passo.titulo}</p>
              {passo.partes.map((parte) => (
                <p key={parte} className="mt-1 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                  {parte}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </AppCard>
  );
}

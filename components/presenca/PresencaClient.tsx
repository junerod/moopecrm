"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AppIcon } from "@/components/ds/AppIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCriarTrabalho,
  useDecidirTrabalho,
  usePresenca,
  useTrabalhos,
  type PostDaPresenca,
  type TrabalhoGuardado,
} from "@/hooks/channels/usePresenca";
import { InstagramLogo, PaperPlaneTilt, WhatsappLogo } from "@/lib/ui/icons";

const ROTULO_STATUS: Record<TrabalhoGuardado["status"], string> = {
  aberto: "Aberto",
  aprovado: "Aprovado",
  publicado: "Publicado",
  recusado: "Recusado",
  falhou: "Não publicou",
};

function Ajuda() {
  return (
    <Card className="space-y-3 p-4" data-testid="presenca-ajuda">
      <h2 className="text-sm font-semibold">Como fazer uma campanha aqui</h2>
      <ol className="list-decimal space-y-1 pl-4 text-sm text-muted-foreground">
        <li>Conecte a conta em Conexões. Se a Meta pedir autorização extra, o Direct que já atende continua.</li>
        <li>Escreva a legenda e guarde o rascunho. Nada publica sozinho.</li>
        <li>Aprove e informe uma imagem em https. Sem imagem, a legenda fica guardada.</li>
        <li>Comentário e Direct entram na caixa. A resposta privada sai uma vez, quando alguém pede.</li>
      </ol>
      <h2 className="text-sm font-semibold">O que esta tela faz — e o que ela não faz</h2>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>
          <strong className="text-foreground">Caixa de entrada.</strong> WhatsApp, Direct e
          comentário no post entram no mesmo lugar, cada um com o ícone dele.
        </li>
        <li>
          <strong className="text-foreground">Posts.</strong> Curtidas e comentários são da
          sua conta. O número de conversas é o que nasceu de um comentário e caiu na caixa.
          Post turbinado e verba de anúncio ficam no Meta Business, não neste login.
        </li>
        <li>
          <strong className="text-foreground">Concorrente.</strong> Cole o texto público.
          A leitura compara com o seu post que mais gerou resposta. Não lê a conta dele.
        </li>
        <li>
          <strong className="text-foreground">Publicar.</strong> Só depois de aprovar, e só
          com uma imagem em https. Legenda sozinha fica guardada.
        </li>
      </ul>
      <p className="text-sm text-muted-foreground">
        O botão de conectar em Conexões não muda. A autorização extra é esta, e se a Meta
        recusar, o Direct que já atende continua.
      </p>
    </Card>
  );
}

function Barra({ valor, max }: { valor: number; max: number }) {
  const pct = max > 0 ? Math.max(4, Math.round((valor / max) * 100)) : 0;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]">
      <div className="h-full rounded-full bg-[var(--color-ai-fg)]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Ranking({ posts }: { posts: PostDaPresenca[] }) {
  const max = posts.reduce((m, p) => Math.max(m, p.comentarios), 0);
  if (posts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="presenca-vazia">
        A conta conectou e não há post recente para ler. Quando publicar, a lista aparece aqui.
      </p>
    );
  }
  return (
    <ol className="space-y-3" data-testid="presenca-ranking">
      {posts.map((p, i) => (
        <li key={p.id} className="space-y-1.5 rounded-lg border border-[var(--color-border)] p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium">
              {i + 1}. {p.legenda.trim() || "(sem legenda)"}
            </p>
            <Badge variant="outline">{p.tipo === "VIDEO" ? "Vídeo" : p.tipo === "CAROUSEL_ALBUM" ? "Carrossel" : "Imagem"}</Badge>
          </div>
          <Barra valor={p.comentarios} max={max} />
          <p className="text-xs text-muted-foreground">
            {p.comentarios} comentários · {p.curtidas} curtidas · {p.conversas}{" "}
            {p.conversas === 1 ? "conversa na caixa" : "conversas na caixa"}
            {p.link ? (
              <>
                {" "}
                ·{" "}
                <a href={p.link} className="underline" target="_blank" rel="noreferrer">
                  abrir o post
                </a>
              </>
            ) : null}
          </p>
        </li>
      ))}
    </ol>
  );
}

function CartaoDeTrabalho({ item }: { item: TrabalhoGuardado }) {
  const decidir = useDecidirTrabalho();
  const [imagem, setImagem] = useState("");
  return (
    <Card className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{item.kind === "rascunho" ? "Rascunho" : "Concorrente"}</Badge>
        <Badge>{ROTULO_STATUS[item.status]}</Badge>
      </div>
      <p className="whitespace-pre-wrap text-sm">{item.corpo}</p>
      {item.status === "aberto" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={decidir.isPending}
            onClick={async () => {
              await decidir.mutateAsync({ id: item.id, acao: "aprovar" });
              toast.success(item.kind === "rascunho" ? "Aprovado. Ainda não foi publicado." : "Leitura guardada.");
            }}
          >
            Aprovar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={decidir.isPending}
            onClick={() => decidir.mutate({ id: item.id, acao: "recusar" })}
          >
            Recusar
          </Button>
        </div>
      ) : null}
      {item.kind === "rascunho" && (item.status === "aprovado" || item.status === "falhou") ? (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await decidir.mutateAsync({ id: item.id, acao: "publicar", imagem_url: imagem });
            toast.success("Publicado na conta conectada.");
            setImagem("");
          }}
        >
          {item.status === "falhou" ? (
            <p className="text-xs text-muted-foreground">A tentativa anterior não saiu. O texto continua aqui.</p>
          ) : null}
          <Label htmlFor={`img-${item.id}`}>Imagem pública (https)</Label>
          <Input
            id={`img-${item.id}`}
            value={imagem}
            onChange={(ev) => setImagem(ev.target.value)}
            placeholder="https://…"
            required
          />
          <Button type="submit" size="sm" disabled={decidir.isPending}>
            Publicar agora
          </Button>
        </form>
      ) : null}
    </Card>
  );
}

export function PresencaClient() {
  const params = useSearchParams();
  const presenca = usePresenca();
  const trabalhos = useTrabalhos();
  const criar = useCriarTrabalho();
  const [material, setMaterial] = useState("");
  const [legenda, setLegenda] = useState("");
  const [colado, setColado] = useState("");
  const dados = presenca.data?.data;
  const avisoComentarios = params.get("comentarios") === "pendente";

  return (
    <div className="space-y-6" data-testid="presenca">
      {avisoComentarios ? (
        <Card className="border-[var(--color-warning-fg)] p-4 text-sm">
          A conta ligou, mas o comentário ainda não entrou no webhook. O Direct continua
          na caixa. Tente a autorização de novo daqui a pouco.
        </Card>
      ) : null}

      <Ajuda />

      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <AppIcon icon={InstagramLogo} tone="violet" />
          <div>
            <h2 className="text-sm font-semibold">
              {dados?.nome ? `@${dados.nome.replace(/^@/, "")}` : "Posts da conta"}
            </h2>
            <p className="text-xs text-muted-foreground">Ordenados por comentário. Curtida desempata.</p>
          </div>
        </div>
        {presenca.isPending ? <p className="text-sm text-muted-foreground">Lendo a conta…</p> : null}
        {presenca.isError ? (
          <p className="text-sm text-muted-foreground">Não deu para ler a conta agora. Tente de novo em alguns minutos.</p>
        ) : null}
        {dados?.situacao === "sem_conta" ? (
          <div className="space-y-2 text-sm" data-testid="presenca-sem-conta">
            <p>Nenhuma conta ligada ainda. O WhatsApp que já atende não muda.</p>
            <Button asChild size="sm">
              <Link href="/app/connections?aba=instagram">Ligar o Instagram</Link>
            </Button>
          </div>
        ) : null}
        {dados?.situacao === "token_expirado" ? (
          <div className="space-y-2 text-sm" data-testid="presenca-token-expirado">
            <p>
              A sessão da Meta expirou. Os posts não voltam sozinhos: autorize a conta de
              novo. O Direct que já atende continua até você concluir.
            </p>
            <Button asChild size="sm">
              <a href="/api/v1/channels/direct/oauth?ampliar=1">Autorizar de novo</a>
            </Button>
          </div>
        ) : null}
        {dados?.situacao === "sem_permissao" ? (
          <div className="space-y-2 text-sm" data-testid="presenca-sem-permissao">
            <p>
              O Direct está ligado com a permissão de mensagem. Posts e comentários pedem
              uma autorização a mais. Se a Meta recusar, você volta para Conexões e o Direct segue.
            </p>
            <Button asChild size="sm">
              <a href="/api/v1/channels/direct/oauth?ampliar=1">Autorizar posts e comentários</a>
            </Button>
          </div>
        ) : null}
        {dados?.situacao === "rede" ? (
          <p className="text-sm text-muted-foreground" data-testid="presenca-rede">
            Não deu para ler a conta agora. {dados.detalhe ?? "Tente de novo em alguns minutos."}
          </p>
        ) : null}
        {dados?.situacao === "pronto" ? <Ranking posts={dados.posts} /> : null}
      </Card>

      <Card className="space-y-2 p-4" data-testid="presenca-anuncios">
        <h2 className="text-sm font-semibold">Post turbinado e campanha paga</h2>
        <p className="text-sm text-muted-foreground">
          Esta conexão lê os posts da conta: comentário, curtida e o que caiu na caixa.
          Não lê verba, alcance de anúncio nem campanha do Gerenciador.
        </p>
        <p className="text-sm text-muted-foreground">
          Isso existe na API de anúncios do Meta Business, com a conta de anúncios ligada
          ao Instagram e a permissão de leitura de anúncios. É outro login, o do Business,
          não o do Direct. Sem essa autorização, uma lista de campanha aqui seria inventada.
        </p>
        <Button asChild size="sm" variant="outline">
          <Link href="/app/campanhas">Campanhas de WhatsApp</Link>
        </Button>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-semibold">Rascunho a partir do material</h2>
          <p className="text-sm text-muted-foreground">
            Cole o que a empresa já diz — oferta, objeção, prova. O texto nasce aberto.
            Aprovar não publica.
          </p>
          <form
            className="grid gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await criar.mutateAsync({
                kind: "rascunho",
                material,
                corpo: legenda.trim() || undefined,
              });
              toast.success("Rascunho guardado. Ainda não foi publicado.");
              setMaterial("");
              setLegenda("");
            }}
          >
            <Label htmlFor="material">Material</Label>
            <Textarea id="material" value={material} onChange={(ev) => setMaterial(ev.target.value)} rows={4} />
            <Label htmlFor="legenda">Legenda, se você já souber o texto</Label>
            <Textarea id="legenda" value={legenda} onChange={(ev) => setLegenda(ev.target.value)} rows={3} />
            <Button type="submit" disabled={criar.isPending}>
              Guardar rascunho
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-semibold">O que o concorrente deixou público</h2>
          <p className="text-sm text-muted-foreground">
            Cole a legenda ou o comentário que você viu. A leitura não inventa alcance,
            salvamento nem verba.
          </p>
          <form
            className="grid gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await criar.mutateAsync({ kind: "concorrente", colado });
              toast.success("Leitura guardada.");
              setColado("");
            }}
          >
            <Label htmlFor="colado">Texto colado</Label>
            <Textarea id="colado" value={colado} onChange={(ev) => setColado(ev.target.value)} rows={6} required />
            <Button type="submit" variant="outline" disabled={criar.isPending}>
              Montar a leitura
            </Button>
          </form>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Guardados</h2>
        {trabalhos.isError ? (
          <p className="text-sm text-muted-foreground">
            Os rascunhos ainda não estão nesta instalação. Atualize o sistema e volte aqui.
            Os posts acima não dependem disso.
          </p>
        ) : null}
        {trabalhos.data?.data.itens.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nada guardado ainda.</p>
        ) : null}
        <div className="grid gap-3">
          {trabalhos.data?.data.itens.map((item) => (
            <CartaoDeTrabalho key={item.id} item={item} />
          ))}
        </div>
      </section>

      <Card className="flex flex-wrap items-center gap-4 p-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <WhatsappLogo size={14} weight="fill" className="text-[var(--color-success-fg)]" /> WhatsApp
        </span>
        <span className="inline-flex items-center gap-1">
          <PaperPlaneTilt size={14} weight="fill" className="text-[var(--moope-primary)]" /> Direct
        </span>
        <span className="inline-flex items-center gap-1">
          <InstagramLogo size={14} weight="fill" className="text-[var(--color-ai-fg)]" /> comentário no post
        </span>
        <Link href="/app/inbox" className="underline">
          Abrir a caixa
        </Link>
      </Card>
    </div>
  );
}

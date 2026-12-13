"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AppIcon } from "@/components/ds/AppIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  buscarMaisPosts,
  useComentariosDoPost,
  useIndicadoresDoPost,
  useResponderComentario,
  useCriarTrabalho,
  useDecidirTrabalho,
  usePresenca,
  useTrabalhos,
  type PostDaPresenca,
  type TrabalhoGuardado,
} from "@/hooks/channels/usePresenca";
import { ChatCircle, Heart, InstagramLogo } from "@/lib/ui/icons";

import { MesaAnuncios } from "./MesaAnuncios";

const ROTULO_STATUS: Record<TrabalhoGuardado["status"], string> = {
  aberto: "Aberto",
  aprovado: "Aprovado",
  publicado: "Publicado",
  recusado: "Recusado",
  falhou: "Não publicou",
};

function Indicadores({ id }: { id: string }) {
  const [aberto, setAberto] = useState(false);
  const lista = useIndicadoresDoPost(id, aberto);
  const dados = lista.data?.data;
  return (
    <div className="space-y-1">
      <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => setAberto((v) => !v)}>
        {aberto ? "Fechar indicadores" : "Indicadores"}
      </Button>
      {aberto && lista.isPending ? <p className="text-xs text-muted-foreground">Lendo alcance e salvos…</p> : null}
      {aberto && dados?.situacao === "sem_permissao" ? (
        <p className="text-xs text-muted-foreground">
          Falta a autorização de indicadores.{" "}
          <a className="underline" href="/api/v1/channels/direct/oauth?ampliar=1">
            Autorizar
          </a>
        </p>
      ) : null}
      {aberto && dados?.situacao === "pronto" ? (
        <p className="text-sm">
          Alcance {dados.alcance ?? "—"} · Salvos {dados.salvos ?? "—"}
        </p>
      ) : null}
    </div>
  );
}

function Respostas({
  id,
  quantidade,
  abertoDeInicio = false,
}: {
  id: string;
  quantidade: number;
  abertoDeInicio?: boolean;
}) {
  const [aberto, setAberto] = useState(abertoDeInicio || quantidade > 0);
  const [texto, setTexto] = useState("");
  const [para, setPara] = useState<string | null>(null);
  const lista = useComentariosDoPost(id, aberto);
  const responder = useResponderComentario();
  const dados = lista.data?.data;
  return (
    <div className="space-y-2">
      <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => setAberto((v) => !v)}>
        {aberto ? "Fechar respostas" : "Ver respostas"}
      </Button>
      {aberto && lista.isPending ? <p className="text-xs text-muted-foreground">Lendo as respostas…</p> : null}
      {aberto && dados?.situacao === "sem_permissao" ? (
        <p className="text-xs text-muted-foreground">
          Falta a autorização de comentários.{" "}
          <a className="underline" href="/api/v1/channels/direct/oauth?ampliar=1">
            Autorizar
          </a>
        </p>
      ) : null}
      {aberto && dados?.situacao === "pronto" && dados.comentarios.length === 0 && quantidade > 0 ? (
        <p className="text-xs text-muted-foreground">
          Este post tem {quantidade} {quantidade === 1 ? "comentário" : "comentários"}, e a Meta não
          entregou o texto. Sem o texto, a caixa de entrada também fica sem ele.{" "}
          <a className="underline" href="/api/v1/channels/direct/oauth?ampliar=1">
            Pedir o texto à Meta
          </a>
        </p>
      ) : null}
      {aberto && dados?.situacao === "pronto" && dados.comentarios.length === 0 && quantidade === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma resposta neste post.</p>
      ) : null}
      {aberto && dados?.situacao === "pronto" && dados.comentarios.length > 0 ? (
        <ul className="space-y-2">
          {dados.comentarios.map((c) => (
            <li key={c.id} className="space-y-2 rounded-lg bg-[var(--color-bg)] px-3 py-2 text-sm">
              <p className="text-xs font-medium">{c.autor ? `@${c.autor}` : "Alguém"}</p>
              <p className="whitespace-pre-wrap">{c.texto || "(sem texto)"}</p>
              <Button type="button" size="sm" variant="ghost" className="h-9 px-2" onClick={() => setPara(c.id)}>
                Responder
              </Button>
              {para === c.id ? (
                <form
                  className="grid gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await responder.mutateAsync({ comentario: c.id, texto });
                    if (r.data.situacao === "pronto") {
                      toast.success("Resposta publicada no post.");
                      setTexto("");
                      setPara(null);
                    } else {
                      toast.error("A Meta não publicou a resposta.");
                    }
                  }}
                >
                  <Input value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Resposta pública" required />
                  <Button type="submit" size="sm" className="h-11" disabled={responder.isPending}>
                    Publicar resposta
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export type FiltroDaGrade = "todos" | "comentario" | "caixa";

export function filtrarPostsDaGrade(posts: PostDaPresenca[], filtro: FiltroDaGrade): PostDaPresenca[] {
  if (filtro === "comentario") return posts.filter((p) => p.comentarios > 0);
  if (filtro === "caixa") return posts.filter((p) => p.conversas > 0);
  return posts;
}

/** Data curta em Brasília, para a grade mostrar a ordem sem ocupar a foto. */
export function dataCurtaDoPost(iso: string | null): string {
  if (!iso) return "Sem data";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "Sem data";
  const parte = (opt: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", { ...opt, timeZone: "America/Sao_Paulo" }).format(data);
  const mes = parte({ month: "short" }).replace(".", "");
  return `${parte({ day: "2-digit" })} ${mes} ${parte({ year: "numeric" })}`;
}

function BalancoDoPost({ post, miudo = false }: { post: PostDaPresenca; miudo?: boolean }) {
  const tamanho = miudo ? 14 : 16;
  return (
    <p className={`flex items-center gap-3 ${miudo ? "text-[11px]" : "text-sm"}`} data-testid="balanco-do-post">
      <span className="inline-flex items-center gap-1" title="Curtidas">
        <Heart
          size={tamanho}
          weight={post.curtidas > 0 ? "fill" : "regular"}
          className={post.curtidas > 0 ? "text-[#e11d48]" : "text-muted-foreground"}
          aria-hidden
        />
        <span className="tabular-nums">{post.curtidas}</span>
      </span>
      <span className="inline-flex items-center gap-1" title="Comentários">
        <ChatCircle
          size={tamanho}
          weight={post.comentarios > 0 ? "fill" : "regular"}
          className={post.comentarios > 0 ? "text-[#6d28d9]" : "text-muted-foreground"}
          aria-hidden
        />
        <span className="tabular-nums">{post.comentarios}</span>
      </span>
    </p>
  );
}

function resumoDaGrade(posts: PostDaPresenca[]): { comentario: number; caixa: number } {
  return {
    comentario: posts.filter((p) => p.comentarios > 0).length,
    caixa: posts.filter((p) => p.conversas > 0).length,
  };
}

function PopupDoPost({ post, onFechar }: { post: PostDaPresenca; onFechar: () => void }) {
  const tipo = post.tipo === "VIDEO" ? "Vídeo" : post.tipo === "CAROUSEL_ALBUM" ? "Carrossel" : "Imagem";
  const titulo = post.legenda.trim().split("\n")[0]?.slice(0, 80) || "Post";
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onFechar(); }}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto" data-testid="post-aberto">
        <DialogHeader>
          <DialogTitle className="pr-8 text-base">{titulo}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          {post.imagem ? (
            <img src={post.imagem} alt="" className="aspect-square w-full rounded-xl object-cover" />
          ) : (
            <div className="flex aspect-square items-center justify-center rounded-xl bg-[var(--color-bg)] text-xs text-muted-foreground">
              Sem imagem
            </div>
          )}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{tipo}</Badge>
              {post.turbinado ? <Badge>Turbinado</Badge> : null}
              <span className="text-xs text-muted-foreground">{dataCurtaDoPost(post.quando)}</span>
            </div>
            <BalancoDoPost post={post} />
            {post.conversas > 0 ? (
              <p className="text-xs text-muted-foreground" data-testid="selo-caixa">
                {post.conversas} na caixa
              </p>
            ) : null}
            <p className="whitespace-pre-wrap text-sm">{post.legenda.trim() || "(sem legenda)"}</p>
            {post.link ? (
              <a href={post.link} className="text-xs underline" target="_blank" rel="noreferrer">
                Abrir o post
              </a>
            ) : null}
          </div>
        </div>
        <Respostas id={post.id} quantidade={post.comentarios} abertoDeInicio />
        <Indicadores id={post.id} />
      </DialogContent>
    </Dialog>
  );
}

function Ranking({ posts, proximo }: { posts: PostDaPresenca[]; proximo: string | null }) {
  const [extras, setExtras] = useState<PostDaPresenca[]>([]);
  const [cursor, setCursor] = useState<string | null>(proximo);
  const [carregando, setCarregando] = useState(false);
  const [filtro, setFiltro] = useState<FiltroDaGrade>("todos");
  const [aberto, setAberto] = useState<string | null>(null);
  const chave = posts.map((p) => p.id).join(",");
  useEffect(() => {
    setExtras([]);
    setCursor(proximo);
    setAberto(null);
  }, [chave, proximo]);
  const todos = [...posts, ...extras.filter((p) => !posts.some((base) => base.id === p.id))];
  const visiveis = filtrarPostsDaGrade(todos, filtro);
  const resumo = resumoDaGrade(todos);
  const escolhido = todos.find((p) => p.id === aberto) ?? null;
  if (todos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="presenca-vazia">
        A conta conectou e não há post recente para ler. Quando publicar, a lista aparece aqui.
      </p>
    );
  }
  const filtros: { id: FiltroDaGrade; rotulo: string }[] = [
    { id: "todos", rotulo: `Todos ${todos.length}` },
    { id: "comentario", rotulo: `Com comentário ${resumo.comentario}` },
    { id: "caixa", rotulo: `Na caixa ${resumo.caixa}` },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar posts" data-testid="filtro-dos-posts">
        {filtros.map((item) => {
          const ligado = filtro === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={ligado}
              onClick={() => {
                setFiltro(item.id);
                setAberto(null);
              }}
              className={`h-8 rounded-full border px-3 text-xs font-medium ${
                ligado
                  ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
              }`}
            >
              {item.rotulo}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground" data-testid="resumo-dos-posts">
        {resumo.comentario} {resumo.comentario === 1 ? "post com comentário" : "posts com comentário"} ·{" "}
        {resumo.caixa} na caixa
      </p>
      {visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="posts-filtro-vazio">
          Nenhum destes posts entra nesse filtro. Os mais recentes podem estar em branco. Carregue mais para ver os anteriores.
        </p>
      ) : (
        <ol className="mx-auto grid max-w-3xl grid-cols-3 gap-x-2 gap-y-4" data-testid="presenca-ranking">
          {visiveis.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={aberto === p.id}
                aria-label={`${dataCurtaDoPost(p.quando)}. ${p.curtidas} curtidas. ${p.comentarios} comentários.`}
                onClick={() => setAberto(p.id)}
                className="w-full text-left"
              >
                <span
                  className={`block aspect-square overflow-hidden rounded-md ${
                    aberto === p.id ? "ring-2 ring-[#6d28d9]" : ""
                  }`}
                >
                  {p.imagem ? (
                    <img src={p.imagem} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center bg-[var(--color-bg)] px-2 text-center text-[11px] text-muted-foreground">
                      Sem imagem
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-[11px] text-muted-foreground">{dataCurtaDoPost(p.quando)}</span>
                <span className="mt-0.5 block">
                  <BalancoDoPost post={p} miudo />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {escolhido ? <PopupDoPost post={escolhido} onFechar={() => setAberto(null)} /> : null}
      {cursor ? (
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full"
          disabled={carregando}
          onClick={async () => {
            setCarregando(true);
            try {
              const pagina = await buscarMaisPosts(cursor);
              if (pagina.data.situacao !== "pronto") {
                setCursor(null);
                return;
              }
              setExtras((atual) => [...atual, ...pagina.data.posts]);
              setCursor(pagina.data.proximo);
            } finally {
              setCarregando(false);
            }
          }}
        >
          {carregando ? "Carregando…" : "Carregar mais"}
        </Button>
      ) : null}
    </div>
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
  const abaInicial =
    params.get("aba") === "anuncios" || params.get("negocio")
      ? "anuncios"
      : params.get("aba") === "publicar"
        ? "publicar"
        : "posts";
  const [aba, setAba] = useState<"posts" | "publicar" | "anuncios">(abaInicial);
  const abas = [
    { id: "posts" as const, rotulo: "Posts" },
    { id: "publicar" as const, rotulo: "Publicar" },
    { id: "anuncios" as const, rotulo: "Anúncios" },
  ];

  return (
    <div className="space-y-4" data-testid="presenca">
      {avisoComentarios ? (
        <Card className="border-[var(--color-warning-fg)] p-4 text-sm">
          A conta ligou, mas o comentário ainda não entrou no webhook. O Direct continua
          na caixa. Tente a autorização de novo daqui a pouco.
        </Card>
      ) : null}

      <div className="grid grid-cols-3 gap-2" role="tablist">
        {abas.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={aba === item.id}
            data-testid={`presenca-aba-${item.id}`}
            onClick={() => setAba(item.id)}
            className={`w-full rounded-full px-2 py-2 text-sm font-medium ${
              aba === item.id
                ? "bg-[var(--color-text)] text-[var(--color-bg)]"
                : "border border-[var(--color-border)] text-[var(--color-text-muted)]"
            }`}
          >
            {item.rotulo}
          </button>
        ))}
      </div>

      {aba === "posts" ? (
      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <AppIcon icon={InstagramLogo} tone="violet" />
          <div>
            <h2 className="text-sm font-semibold">
              {dados?.nome ? `@${dados.nome.replace(/^@/, "")}` : "Posts da conta"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Embaixo de cada foto: a data, as curtidas e os comentários. Toque para abrir a legenda e responder.
            </p>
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
        {dados?.situacao === "pronto" ? (
          <>
            <div className="grid grid-cols-2 gap-2" data-testid="presenca-faixa">
              <div className="rounded-xl bg-[var(--color-bg)] px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums">{dados.seguidores ?? "—"}</p>
                <p className="text-xs text-muted-foreground">Seguidores</p>
              </div>
              <div className="rounded-xl bg-[var(--color-bg)] px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums">{dados.totalPosts ?? "—"}</p>
                <p className="text-xs text-muted-foreground">Posts na conta</p>
              </div>
            </div>
            <Ranking posts={dados.posts} proximo={dados.proximo} />
          </>
        ) : null}
        <Link href="/app/inbox" className="text-xs underline text-muted-foreground">
          Abrir a caixa
        </Link>
      </Card>
      ) : null}

      {aba === "anuncios" ? (
        <MesaAnuncios aviso={params.get("negocio")} motivo={params.get("motivo")} />
      ) : null}

      {aba === "publicar" ? (
      <div className="space-y-4">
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
      </div>
      ) : null}
    </div>
  );
}

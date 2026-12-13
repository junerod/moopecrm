"use client";
import { useEffect, useState } from "react";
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
import { InstagramLogo } from "@/lib/ui/icons";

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

function Respostas({ id, quantidade }: { id: string; quantidade: number }) {
  const [aberto, setAberto] = useState(quantidade > 0);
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

function CartaoDePost({ post }: { post: PostDaPresenca }) {
  const tipo = post.tipo === "VIDEO" ? "Vídeo" : post.tipo === "CAROUSEL_ALBUM" ? "Carrossel" : "Imagem";
  return (
    <li className="space-y-3 rounded-2xl border border-[var(--color-border)] p-3">
      {post.imagem ? (
        <img src={post.imagem} alt="" className="aspect-[4/5] max-h-96 w-full rounded-xl object-cover" />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-xl bg-[var(--color-bg)] text-xs text-muted-foreground">
          A Meta não mandou a imagem deste post.
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium">{post.legenda.trim() || "(sem legenda)"}</p>
        <Badge variant="outline">{tipo}</Badge>
      </div>
      {post.turbinado ? <Badge>Turbinado</Badge> : null}
      <p className="text-xs text-muted-foreground">
        {post.comentarios} comentários · {post.curtidas} curtidas · {post.conversas}{" "}
        {post.conversas === 1 ? "conversa na caixa" : "conversas na caixa"}
        {post.link ? (
          <>
            {" "}
            ·{" "}
            <a href={post.link} className="underline" target="_blank" rel="noreferrer">
              abrir o post
            </a>
          </>
        ) : null}
      </p>
      <p className="text-xs text-muted-foreground">A Meta não lista quem curtiu. Só a quantidade.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Indicadores id={post.id} />
        <Respostas id={post.id} quantidade={post.comentarios} />
      </div>
    </li>
  );
}

function Ranking({ posts, proximo }: { posts: PostDaPresenca[]; proximo: string | null }) {
  const [extras, setExtras] = useState<PostDaPresenca[]>([]);
  const [cursor, setCursor] = useState<string | null>(proximo);
  const [carregando, setCarregando] = useState(false);
  const chave = posts.map((p) => p.id).join(",");
  useEffect(() => {
    setExtras([]);
    setCursor(proximo);
  }, [chave, proximo]);
  const visiveis = [...posts, ...extras.filter((p) => !posts.some((base) => base.id === p.id))];
  if (visiveis.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="presenca-vazia">
        A conta conectou e não há post recente para ler. Quando publicar, a lista aparece aqui.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <ol className="space-y-3" data-testid="presenca-ranking">
        {visiveis.map((p) => (
          <CartaoDePost key={p.id} post={p} />
        ))}
      </ol>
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
            <p className="text-xs text-muted-foreground">Os mais recentes primeiro. Carregue mais para ver os anteriores.</p>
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

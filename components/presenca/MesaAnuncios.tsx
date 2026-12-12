"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDesligarMetaNegocio, useMetaNegocio, type CampanhaNoPainel, type ContaNoPainel } from "@/hooks/channels/useMetaNegocio";

const MOTIVO: Record<string, string> = {
  cancelado: "Você cancelou na Meta. Nada foi ligado.",
  app_nao_configurado: "O app da Meta não está configurado neste servidor.",
  app_facebook_ausente:
    "Falta o app do Facebook neste servidor. O app do Instagram não abre o Meta Business.",
  troca_falhou:
    "A Meta não entregou o acesso. No app, ative o login do Facebook e a leitura de anúncios, e cadastre o endereço de retorno.",
  gravar: "A autorização passou, mas não consegui guardar a conexão.",
  state_invalido: "A autorização expirou. Tente de novo.",
  sessao: "A autorização não bate com este navegador. Tente de novo.",
  codigo_ausente: "A Meta voltou sem o código. Tente de novo.",
  segredo_indisponivel: "O servidor não conseguiu assinar a ida até a Meta.",
  pessoa_ausente: "A Meta não disse quem autorizou.",
};

function dinheiro(valor: number | null, moeda: string): string {
  if (valor == null) return "—";
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda || "BRL" }).format(valor);
  } catch {
    return valor.toLocaleString("pt-BR");
  }
}

function numero(valor: number | null): string {
  if (valor == null) return "—";
  return valor.toLocaleString("pt-BR");
}

function RetornoDoFacebook({ url }: { url: string }) {
  return (
    <div className="space-y-2 rounded-xl bg-[var(--color-bg)] p-3 text-xs" data-testid="negocio-retorno">
      <p className="text-sm text-foreground">
        O app do Facebook que já está neste servidor é o que abre anúncio. O produto do Instagram não abre esse login.
        O Facebook recusou porque este endereço ainda não está na lista de redirecionamento desse app.
      </p>
      <p className="break-all font-mono text-[var(--color-text)]">{url}</p>
      <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
        <li>Abra o app do Facebook em developers.facebook.com. É o app já usado aqui, sem criar outro.</li>
        <li>Em Login do Facebook, ative o login de OAuth do cliente e o da Web.</li>
        <li>Cole o endereço acima em URIs de redirecionamento OAuth válidos e salve.</li>
        <li>Volte aqui e clique em Conectar de novo.</li>
      </ol>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-11"
        onClick={() => {
          void navigator.clipboard?.writeText(url);
        }}
      >
        Copiar endereço
      </Button>
    </div>
  );
}

function ContaCard({ conta }: { conta: ContaNoPainel }) {
  return (
    <Card className="space-y-1 p-4">
      <p className="text-sm font-semibold">{conta.nome}</p>
      <p className="text-xs text-muted-foreground">{conta.status}</p>
      <p className="text-sm">Gasto acumulado {dinheiro(conta.gasto, conta.moeda)}</p>
    </Card>
  );
}

function Linha({ campanha }: { campanha: CampanhaNoPainel }) {
  return (
    <li className="grid gap-1 border-b border-[var(--color-border)] py-3 text-sm last:border-0 md:grid-cols-[1.4fr_0.6fr_0.8fr_repeat(3,0.7fr)] md:items-center">
      <div>
        <p className="font-medium">{campanha.nome}</p>
        <p className="text-xs text-muted-foreground">{campanha.conta}</p>
      </div>
      <p>{campanha.status}</p>
      <p>{dinheiro(campanha.verba, campanha.moeda)}</p>
      <p>{numero(campanha.alcance)} alcance</p>
      <p>{numero(campanha.impressoes)} impressões</p>
      <p>{numero(campanha.cliques)} cliques</p>
    </li>
  );
}

export function MesaAnuncios({ aviso, motivo }: { aviso: string | null; motivo: string | null }) {
  const painel = useMetaNegocio(true);
  const sair = useDesligarMetaNegocio();
  const dados = painel.data?.data;

  return (
    <div className="space-y-4" data-testid="mesa-anuncios">
      {aviso === "ok" ? (
        <p className="text-sm text-[var(--color-success-fg)]">Meta Business ligado. Os números abaixo vêm da Meta.</p>
      ) : null}
      {aviso === "erro" ? (
        <p className="text-sm text-[var(--color-warning-fg)]">{MOTIVO[motivo ?? ""] ?? "Não deu para ligar. Tente de novo."}</p>
      ) : null}

      {painel.isPending ? <p className="text-sm text-muted-foreground">Lendo o Meta Business…</p> : null}
      {painel.isError ? (
        <p className="text-sm text-muted-foreground">Não deu para abrir o painel agora. Tente de novo em alguns minutos.</p>
      ) : null}

      {dados?.situacao === "sem_conexao" ? (
        <Card className="space-y-3 p-4" data-testid="negocio-sem-conexao">
          <h2 className="text-sm font-semibold">Meta Business</h2>
          <p className="text-sm text-muted-foreground">
            Liga a conta de anúncios. Aqui entram campanha, verba dos últimos 7 dias, alcance, impressão e clique.
            O Direct do Instagram não muda.
          </p>
          {dados.retorno ? <RetornoDoFacebook url={dados.retorno} /> : null}
          <Button asChild size="sm">
            <a href="/api/v1/channels/meta-business/oauth">Conectar Meta Business</a>
          </Button>
        </Card>
      ) : null}

      {dados?.situacao === "token_expirado" ? (
        <Card className="space-y-2 p-4 text-sm">
          <p>A sessão do Meta Business expirou. Autorize de novo para os anúncios voltarem.</p>
          <Button asChild size="sm">
            <a href="/api/v1/channels/meta-business/oauth">Autorizar de novo</a>
          </Button>
        </Card>
      ) : null}

      {dados?.situacao === "sem_permissao" ? (
        <Card className="space-y-2 p-4 text-sm">
          <p>
            A pessoa ligou, mas a Meta não deixou ler anúncios. No app, libere a leitura de anúncios e autorize de novo.
          </p>
          <Button asChild size="sm">
            <a href="/api/v1/channels/meta-business/oauth">Autorizar de novo</a>
          </Button>
        </Card>
      ) : null}

      {dados?.situacao === "rede" ? (
        <p className="text-sm text-muted-foreground">Não deu para ler os anúncios agora. Tente de novo em alguns minutos.</p>
      ) : null}

      {dados?.situacao === "pronto" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">{dados.nome ?? "Conta ligada"}</h2>
              <p className="text-xs text-muted-foreground">Últimos 7 dias. O que a Meta não mandou fica em branco.</p>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={sair.isPending} onClick={() => sair.mutate()}>
              Desligar
            </Button>
          </div>
          {dados.contas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              A pessoa autorizou, mas a Meta não devolveu conta de anúncios. Ela precisa ser admin da conta no Gerenciador.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {dados.contas.map((conta) => (
                <ContaCard key={conta.id} conta={conta} />
              ))}
            </div>
          )}
          <Card className="p-4">
            <h3 className="text-sm font-semibold">Campanhas</h3>
            {dados.campanhas.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Nenhuma campanha nestas contas.</p>
            ) : (
              <ul className="mt-1">
                {dados.campanhas.map((campanha) => (
                  <Linha key={campanha.id} campanha={campanha} />
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}

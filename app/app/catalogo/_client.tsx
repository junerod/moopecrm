"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { ChipFiltro, FaixaDeIndicadores } from "@/components/ds/FaixaOperacional";
import { PageHeader } from "@/components/ds/PageHeader";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import {
  centavosDeTexto,
  textoDeCentavos,
  ROTULO_DA_DISPONIBILIDADE,
  type Disponibilidade,
  type ItemDeCatalogo,
  type KindDoCatalogo,
  type ModoDePreco,
} from "@/lib/catalogo/item";
import { Tag } from "@/lib/ui/icons";

interface Lista {
  data: { ligado: boolean; itens: ItemDeCatalogo[] };
}

const VAZIO = {
  kind: "servico" as KindDoCatalogo,
  name: "",
  description: "",
  unit: "",
  price_mode: "sob_consulta" as ModoDePreco,
  preco: "",
  availability: "disponivel" as Disponibilidade,
  active: true,
};

export function CatalogoClient({ podeEditar }: { podeEditar: boolean }) {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: ["catalogo-itens"],
    queryFn: () => apiClient.get<Lista>("/api/v1/catalogo/itens"),
  });
  const [form, setForm] = useState(VAZIO);
  const [editando, setEditando] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const [recorte, setRecorte] = useState<
    "todos" | "produto" | "servico" | "consulta" | "encomenda" | "fora"
  >("todos");

  const ligado = consulta.data?.data.ligado === true;
  const itens = useMemo(() => consulta.data?.data.itens ?? [], [consulta.data]);
  const visiveis = useMemo(() => {
    if (recorte === "produto" || recorte === "servico") return itens.filter((item) => item.kind === recorte);
    if (recorte === "consulta") return itens.filter((item) => item.price_mode === "sob_consulta");
    if (recorte === "encomenda") return itens.filter((item) => item.availability === "sob_encomenda");
    if (recorte === "fora") return itens.filter((item) => item.availability === "indisponivel");
    return itens;
  }, [itens, recorte]);
  const contagem = useMemo(
    () => ({
      todos: itens.length,
      produtos: itens.filter((item) => item.kind === "produto").length,
      servicos: itens.filter((item) => item.kind === "servico").length,
      consulta: itens.filter((item) => item.price_mode === "sob_consulta").length,
    }),
    [itens],
  );

  function carregar(item: ItemDeCatalogo) {
    setEditando(item.id);
    setForm({
      kind: item.kind,
      name: item.name,
      description: item.description,
      unit: item.unit ?? "",
      price_mode: item.price_mode,
      preco: item.price_cents == null ? "" : textoDeCentavos(item.price_cents),
      availability: item.availability ?? "disponivel",
      active: item.active,
    });
  }

  async function gravar() {
    const price_cents = form.price_mode === "fixo" ? centavosDeTexto(form.preco) : null;
    if (form.price_mode === "fixo" && price_cents == null) {
      toast.error("Informe o valor, como 180,00, ou marque sob consulta.");
      return;
    }
    const corpo = {
      kind: form.kind,
      name: form.name,
      description: form.description,
      unit: form.unit,
      price_mode: form.price_mode,
      price_cents,
      availability: form.availability,
      active: form.active,
    };
    setGravando(true);
    try {
      if (editando) {
        await apiClient.patch(`/api/v1/catalogo/itens/${editando}`, corpo);
        toast.success("Item atualizado.");
      } else {
        await apiClient.post("/api/v1/catalogo/itens", corpo);
        toast.success("Item no catálogo.");
      }
      setForm(VAZIO);
      setEditando(null);
      await qc.invalidateQueries({ queryKey: ["catalogo-itens"] });
    } catch (err) {
      showApiError(err);
    } finally {
      setGravando(false);
    }
  }

  async function apagar(id: string) {
    try {
      await apiClient.delete(`/api/v1/catalogo/itens/${id}`);
      if (editando === id) {
        setEditando(null);
        setForm(VAZIO);
      }
      toast.success("Item saiu do catálogo.");
      await qc.invalidateQueries({ queryKey: ["catalogo-itens"] });
    } catch (err) {
      showApiError(err);
    }
  }

  async function enviarFoto(id: string, arquivo: File) {
    const body = new FormData();
    body.set("arquivo", arquivo);
    try {
      const res = await fetch(`/api/v1/catalogo/itens/${id}/imagem`, { method: "POST", body });
      if (!res.ok) {
        toast.error("Não deu para guardar a foto. Use PNG, JPG ou WebP de até 1,5 MB.");
        return;
      }
      toast.success("Foto guardada.");
      await qc.invalidateQueries({ queryKey: ["catalogo-itens"] });
    } catch (err) {
      showApiError(err);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-6" data-testid="catalogo-pagina">
      <PageHeader
        icon={<AppIcon icon={Tag} tone="blue" size="lg" />}
        titulo="Produtos e serviços"
        descricao="O que a empresa oferece. A IA só cita o que está aqui, e só com o módulo ligado. A foto não sai sozinha no WhatsApp."
      />

      {consulta.isLoading ? <p className="text-sm text-[var(--color-text-muted)]">Carregando…</p> : null}

      {consulta.isSuccess && !ligado ? (
        <AppCard testid="catalogo-desligado">
          <h2 className="text-sm font-semibold">O catálogo está desligado</h2>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Enquanto estiver desligado, a IA não consulta estes itens e a automação não envia preço daqui.
            Um administrador liga em Módulos.
          </p>
          <Link href="/app/settings/modulos" className="mt-3 inline-block text-sm font-medium underline">
            Abrir módulos
          </Link>
        </AppCard>
      ) : null}

      <FaixaDeIndicadores
        itens={[
          { id: "todos", valor: contagem.todos, rotulo: "No catálogo", ativo: recorte === "todos", onClick: () => setRecorte("todos") },
          { id: "produtos", valor: contagem.produtos, rotulo: "Produtos", ativo: recorte === "produto", onClick: () => setRecorte("produto") },
          { id: "servicos", valor: contagem.servicos, rotulo: "Serviços", ativo: recorte === "servico", onClick: () => setRecorte("servico") },
          { id: "consulta", valor: contagem.consulta, rotulo: "Sob consulta", ativo: recorte === "consulta", onClick: () => setRecorte("consulta") },
        ]}
      />
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ChipFiltro ativo={recorte === "todos"} onClick={() => setRecorte("todos")}>Todos</ChipFiltro>
        <ChipFiltro ativo={recorte === "produto"} onClick={() => setRecorte("produto")}>Produtos</ChipFiltro>
        <ChipFiltro ativo={recorte === "servico"} onClick={() => setRecorte("servico")}>Serviços</ChipFiltro>
        <ChipFiltro ativo={recorte === "encomenda"} onClick={() => setRecorte("encomenda")}>Sob encomenda</ChipFiltro>
        <ChipFiltro ativo={recorte === "fora"} onClick={() => setRecorte("fora")}>Fora de linha</ChipFiltro>
      </div>

      {ligado ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {visiveis.length === 0 ? (
              <AppCard>
                <p className="text-sm text-[var(--color-text-muted)]">
                  Nenhum item neste recorte. Nome é o único campo obrigatório. Valor pode ficar sob consulta.
                </p>
              </AppCard>
            ) : (
              visiveis.map((item) => (
                <AppCard key={item.id} testid="catalogo-item">
                  <div className="flex gap-3">
                    {item.image_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/v1/catalogo/itens/${item.id}/imagem`}
                        alt=""
                        className="h-20 w-20 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-[var(--moope-primary-bg)] text-xs text-[var(--moope-primary)]">
                        Sem foto
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-[var(--moope-navy)]">{item.name}</h2>
                        <span className="text-base font-semibold tabular-nums text-[var(--moope-navy)]">
                          {item.price_mode === "sob_consulta" || item.price_cents == null
                            ? "Sob consulta"
                            : `R$ ${textoDeCentavos(item.price_cents)}`}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <StatusBadge tone={item.kind === "produto" ? "blue" : "teal"}>
                          {item.kind === "produto" ? "Produto" : "Serviço"}
                        </StatusBadge>
                        <StatusBadge
                          tone={
                            item.availability === "indisponivel"
                              ? "red"
                              : item.availability === "sob_encomenda"
                                ? "amber"
                                : "green"
                          }
                        >
                          {ROTULO_DA_DISPONIBILIDADE[item.availability ?? "disponivel"]}
                        </StatusBadge>
                        {item.unit ? <StatusBadge tone="indigo">{item.unit}</StatusBadge> : null}
                        {item.active ? null : <StatusBadge tone="amber">Oculto</StatusBadge>}
                      </div>
                      {item.description ? (
                        <p className="mt-2 line-clamp-2 text-sm text-[var(--color-text-muted)]">{item.description}</p>
                      ) : null}
                      {podeEditar ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => carregar(item)}>
                            Editar
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => void apagar(item.id)}>
                            Apagar
                          </Button>
                          <label className="text-xs text-[var(--color-text-muted)]">
                            Foto
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="ml-2 text-xs"
                              onChange={(e) => {
                                const arquivo = e.target.files?.[0];
                                if (arquivo) void enviarFoto(item.id, arquivo);
                              }}
                            />
                          </label>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </AppCard>
              ))
            )}
          </div>

          {podeEditar ? (
            <AppCard testid="catalogo-form">
              <h2 className="text-sm font-semibold">{editando ? "Editar item" : "Novo item"}</h2>
              <div className="mt-3 grid gap-3">
                <label className="grid gap-1 text-sm">
                  Tipo
                  <select
                    className="h-9 rounded-md border border-[var(--color-border)] bg-transparent px-2"
                    value={form.kind}
                    onChange={(e) => setForm({ ...form, kind: e.target.value as KindDoCatalogo })}
                  >
                    <option value="servico">Serviço</option>
                    <option value="produto">Produto</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Nome
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </label>
                <label className="grid gap-1 text-sm">
                  Descrição
                  <Textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Unidade
                  <Input
                    value={form.unit}
                    placeholder="peça, hora, sessão — pode ficar vazio"
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Valor
                  <select
                    className="h-9 rounded-md border border-[var(--color-border)] bg-transparent px-2"
                    value={form.price_mode}
                    onChange={(e) => setForm({ ...form, price_mode: e.target.value as ModoDePreco })}
                  >
                    <option value="sob_consulta">Sob consulta</option>
                    <option value="fixo">Valor fixo</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Disponibilidade
                  <select
                    className="h-9 rounded-md border border-[var(--color-border)] bg-transparent px-2"
                    value={form.availability}
                    onChange={(e) =>
                      setForm({ ...form, availability: e.target.value as Disponibilidade })
                    }
                  >
                    {(Object.keys(ROTULO_DA_DISPONIBILIDADE) as Disponibilidade[]).map((chave) => (
                      <option key={chave} value={chave}>
                        {ROTULO_DA_DISPONIBILIDADE[chave]}
                      </option>
                    ))}
                  </select>
                </label>
                {form.price_mode === "fixo" ? (
                  <label className="grid gap-1 text-sm">
                    Valor em reais
                    <Input
                      value={form.preco}
                      placeholder="180,00"
                      onChange={(e) => setForm({ ...form, preco: e.target.value })}
                    />
                  </label>
                ) : null}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  />
                  Visível para a IA e para a automação
                </label>
                <div className="flex gap-2">
                  <Button type="button" disabled={gravando || !form.name.trim()} onClick={() => void gravar()}>
                    {editando ? "Salvar alterações" : "Adicionar"}
                  </Button>
                  {editando ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setEditando(null);
                        setForm(VAZIO);
                      }}
                    >
                      Cancelar
                    </Button>
                  ) : null}
                </div>
              </div>
            </AppCard>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

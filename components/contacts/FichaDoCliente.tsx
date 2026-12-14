"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useUpdateContact } from "@/hooks/contacts/useUpdateContact";
import {
  MODELOS_DE_PARTIDA,
  PAPEIS_DE_ENDERECO,
  ROTULO_DO_ENDERECO,
  camposEmAberto,
  montarProposta,
  perguntaDoQueFalta,
  soDigitosCep,
  type EnderecoDaFicha,
  type PapelDeEndereco,
  type StatusDaProposta,
} from "@/lib/crm/ficha";
import type { Contact } from "@/lib/types/contacts";
import { DocumentosDoCliente } from "@/components/contacts/DocumentosDoCliente";
import { LinhasDaProposta, type LinhaEscolhida } from "@/components/contacts/LinhasDaProposta";

const PASSOS = ["Quem é", "Endereços", "Proposta"] as const;

interface Modelo {
  id: string;
  nome: string;
  corpo: string;
}

interface Proposta {
  id: string;
  titulo: string | null;
  corpo: string;
  status: StatusDaProposta;
}

interface Props {
  contact: Contact;
  podeEditar: boolean;
  podeExcluir: boolean;
  onExcluir: () => void;
  onVerHistorico: () => void;
}

function vazio(): EnderecoDaFicha {
  return { papel: "residencial" };
}

export function FichaDoCliente({ contact, podeEditar }: Props) {
  const atualizar = useUpdateContact(contact.id);
  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState(contact.name ?? "");
  const [telefone, setTelefone] = useState(contact.phone_number ?? "");
  const [email, setEmail] = useState(contact.email ?? "");
  const [qualificado, setQualificado] = useState(contact.qualificado === true);
  const [enderecos, setEnderecos] = useState<Record<PapelDeEndereco, EnderecoDaFicha>>(() => {
    const base = {} as Record<PapelDeEndereco, EnderecoDaFicha>;
    for (const papel of PAPEIS_DE_ENDERECO) base[papel] = { ...vazio(), papel };
    return base;
  });
  const [modelos, setModelos] = useState<Modelo[]>([]);
  const [propostas, setPropostas] = useState<Proposta[]>([]);
  const [corpo, setCorpo] = useState("");
  const [titulo, setTitulo] = useState("");
  const [propostaId, setPropostaId] = useState<string | null>(null);
  const [modeloId, setModeloId] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusDaProposta>("rascunho");
  const [linhas, setLinhas] = useState<LinhaEscolhida[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscandoCep, setBuscandoCep] = useState<PapelDeEndereco | null>(null);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const [end, mods, props] = await Promise.all([
          apiClient.get<{ data: { itens: EnderecoDaFicha[] } }>(
            `/api/v1/contacts/${contact.id}/enderecos`,
          ),
          apiClient.get<{ data: { itens: Modelo[] } }>("/api/v1/ficha/modelos"),
          apiClient.get<{ data: { itens: Proposta[] } }>(
            `/api/v1/contacts/${contact.id}/propostas`,
          ),
        ]);
        if (!vivo) return;
        setEnderecos((atual) => {
          const prox = { ...atual };
          for (const item of end.data.itens) prox[item.papel] = { ...prox[item.papel], ...item };
          return prox;
        });
        setModelos(mods.data.itens);
        setPropostas(props.data.itens);
        const primeira = props.data.itens[0];
        if (primeira) {
          setPropostaId(primeira.id);
          setTitulo(primeira.titulo ?? "");
          setCorpo(primeira.corpo);
          setStatus(primeira.status);
        }
      } catch {
        if (!vivo) return;
        setAviso("A ficha ainda não está nesta instalação. Atualize o sistema para gravar endereço e proposta.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [contact.id]);

  const pessoa = useMemo(
    () => ({
      nome: nome || contact.display_name,
      telefone,
      email,
    }),
    [nome, telefone, email, contact.display_name],
  );

  function editarEndereco(papel: PapelDeEndereco, patch: Partial<EnderecoDaFicha>) {
    setEnderecos((atual) => ({ ...atual, [papel]: { ...atual[papel], ...patch, papel } }));
  }

  async function salvarPessoa() {
    const patch: {
      name?: string;
      phone_number?: string;
      email?: string;
      qualificado: boolean;
    } = { qualificado };
    if (nome.trim()) patch.name = nome.trim();
    if (telefone.trim()) patch.phone_number = telefone.trim();
    if (email.trim()) patch.email = email.trim();
    try {
      await atualizar.mutateAsync(patch);
      toast.success("Ficha atualizada.");
      setPasso(1);
    } catch (err) {
      showApiError(err);
    }
  }

  async function buscarCep(papel: PapelDeEndereco) {
    const cep = soDigitosCep(enderecos[papel].cep ?? "");
    if (cep.length !== 8) {
      toast.error("CEP precisa de 8 dígitos.");
      return;
    }
    setBuscandoCep(papel);
    try {
      const res = await apiClient.get<{
        data: {
          encontrado: boolean;
          sugestao: { logradouro: string; bairro: string; cidade: string; uf: string } | null;
        };
      }>(`/api/v1/cep/${cep}`);
      if (!res.data.encontrado || !res.data.sugestao) {
        toast.message("CEP não encontrado. Preencha a rua na mão.");
        return;
      }
      const s = res.data.sugestao;
      editarEndereco(papel, {
        cep,
        logradouro: s.logradouro || enderecos[papel].logradouro,
        bairro: s.bairro || enderecos[papel].bairro,
        cidade: s.cidade,
        uf: s.uf,
        mesmo_que: null,
      });
      toast.success("Rua, bairro e cidade preenchidos. Confira o número.");
    } catch (err) {
      showApiError(err);
    } finally {
      setBuscandoCep(null);
    }
  }

  async function salvarEnderecos() {
    const itens = PAPEIS_DE_ENDERECO.map((papel) => enderecos[papel]).filter((item) => {
      if (item.mesmo_que) return true;
      return Boolean(
        item.cep || item.logradouro || item.numero || item.complemento || item.bairro || item.cidade || item.uf,
      );
    });
    try {
      await apiClient.put(`/api/v1/contacts/${contact.id}/enderecos`, { itens });
      toast.success("Endereços gravados.");
      setPasso(2);
    } catch (err) {
      showApiError(err);
    }
  }

  function aplicarModelo(nomeModelo: string, texto: string, id?: string) {
    const lista = PAPEIS_DE_ENDERECO.map((papel) => enderecos[papel]);
    setTitulo(nomeModelo);
    setCorpo(montarProposta(texto, pessoa, lista));
    setModeloId(id ?? null);
    setPropostaId(null);
    setStatus("rascunho");
  }

  async function salvarProposta(proximo: StatusDaProposta) {
    const itens = linhas.map((linha) => ({
      catalog_item_id: linha.catalog_item_id,
      quantity: linha.quantity,
    }));
    const levaItens = proximo === "rascunho" || proximo === "pronta";
    try {
      if (propostaId) {
        const res = await apiClient.patch<{ data: { item: Proposta } }>(
          `/api/v1/contacts/${contact.id}/propostas/${propostaId}`,
          { titulo, corpo, status: proximo, template_id: modeloId, ...(levaItens ? { itens } : {}) },
        );
        setStatus(res.data.item.status);
      } else {
        const res = await apiClient.post<{ data: { item: Proposta } }>(
          `/api/v1/contacts/${contact.id}/propostas`,
          { titulo, corpo, pessoa, template_id: modeloId, ...(levaItens ? { itens } : {}) },
        );
        setPropostaId(res.data.item.id);
        setCorpo(res.data.item.corpo);
        if (proximo !== "rascunho") {
          await apiClient.patch(`/api/v1/contacts/${contact.id}/propostas/${res.data.item.id}`, {
            status: proximo,
          });
        }
        setStatus(proximo);
      }
      toast.success(
        proximo === "enviada"
          ? "Marcada como enviada. A mensagem não saiu daqui."
          : "Proposta guardada.",
      );
    } catch (err) {
      showApiError(err);
    }
  }

  async function guardarModelo() {
    if (!titulo.trim()) {
      toast.error("Dê um nome ao modelo.");
      return;
    }
    try {
      const res = await apiClient.post<{ data: { item: Modelo } }>("/api/v1/ficha/modelos", {
        nome: titulo.trim(),
        corpo,
      });
      setModelos((atual) => [res.data.item, ...atual]);
      toast.success("Modelo disponível para o time.");
    } catch (err) {
      showApiError(err);
    }
  }

  async function enviarWord(arquivo: File) {
    const nome = titulo.trim() || arquivo.name.replace(/\.docx$/i, "");
    const body = new FormData();
    body.set("arquivo", arquivo);
    body.set("nome", nome);
    try {
      const res = await fetch("/api/v1/ficha/modelos/arquivo", { method: "POST", body });
      if (!res.ok) {
        toast.error("O Word precisa ser .docx e o repositório precisa estar configurado.");
        return;
      }
      const json = (await res.json()) as { data: { item: Modelo } };
      setModelos((atual) => [json.data.item, ...atual]);
      aplicarModelo(json.data.item.nome, json.data.item.corpo);
      toast.success("Modelo Word disponível para o time.");
    } catch (err) {
      showApiError(err);
    }
  }

  async function fecharPdf() {
    if (!propostaId) {
      toast.error("Guarde a proposta antes de gerar o PDF.");
      return;
    }
    try {
      await apiClient.post(`/api/v1/contacts/${contact.id}/propostas/${propostaId}/pdf`, { pessoa });
      toast.success("PDF fechado. Ele fica nesta ficha. A mensagem não saiu.");
    } catch (err) {
      showApiError(err);
    }
  }

  const faltando = camposEmAberto(corpo);
  const pergunta = perguntaDoQueFalta(faltando);

  return (
    <section className="space-y-4" data-testid="ficha-wizard">
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-teal)]">
          Ficha do cliente
        </p>
        <h2 className="mt-1 text-lg font-semibold text-[var(--color-text)]">
          Nada aqui é obrigatório
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-muted)]">
          Grave o que já souber. Qualificado ou não, a pessoa continua na lista. A proposta
          abre para a equipe ajustar e só sai quando alguém manda na conversa.
        </p>
        <ol className="mt-4 flex flex-wrap items-center gap-2">
          {PASSOS.map((rotulo, i) => (
            <li key={rotulo} className="flex items-center gap-2">
              <button
                type="button"
                className={
                  i === passo
                    ? "inline-flex h-8 items-center gap-2 rounded-full bg-[var(--moope-navy)] px-3 text-xs font-semibold text-white"
                    : "inline-flex h-8 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-[var(--color-text-muted)]"
                }
                onClick={() => setPasso(i)}
              >
                <span
                  className={
                    i === passo
                      ? "grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] text-[var(--moope-navy)]"
                      : "grid h-5 w-5 place-items-center rounded-full bg-[var(--color-border)] text-[11px]"
                  }
                >
                  {i + 1}
                </span>
                {rotulo}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {aviso ? (
        <p className="rounded-xl border border-[var(--color-border)] p-3 text-sm text-[var(--color-text-muted)]">
          {aviso}
        </p>
      ) : null}

      {passo === 0 ? (
        <div className="grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Nome
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Opcional" disabled={!podeEditar} />
          </label>
          <label className="grid gap-1 text-sm">
            Telefone
            <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="Opcional" disabled={!podeEditar} />
          </label>
          <label className="grid gap-1 text-sm">
            E-mail
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Opcional" disabled={!podeEditar} />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={!podeEditar}
              data-testid="ficha-qualificado"
              aria-pressed={qualificado}
              className={
                qualificado
                  ? "rounded-full bg-[var(--color-teal)] px-4 py-2 text-sm font-medium text-white"
                  : "rounded-full border border-[var(--color-border)] px-4 py-2 text-sm"
              }
              onClick={() => setQualificado((v) => !v)}
            >
              {qualificado ? "Qualificado" : "Ainda não qualificado"}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3 md:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setPasso(1)}>
              Pular
            </Button>
            <Button type="button" disabled={!podeEditar || atualizar.isPending} onClick={() => void salvarPessoa()}>
              Salvar e ver endereços
            </Button>
          </div>
        </div>
      ) : null}

      {passo === 1 ? (
        <div className="space-y-3">
          {PAPEIS_DE_ENDERECO.map((papel) => {
            const item = enderecos[papel];
            const aponta = Boolean(item.mesmo_que);
            return (
              <div
                key={papel}
                className="grid gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm md:grid-cols-6"
              >
                <p className="text-sm font-semibold md:col-span-6">{ROTULO_DO_ENDERECO[papel]}</p>
                {papel === "cobranca" || papel === "entrega" ? (
                  <label className="grid gap-1 text-xs md:col-span-6">
                    Igual a
                    <select
                      className="h-9 rounded-md border border-[var(--color-border)] bg-transparent px-2 text-sm"
                      value={item.mesmo_que ?? ""}
                      disabled={!podeEditar}
                      onChange={(e) =>
                        editarEndereco(papel, {
                          mesmo_que: (e.target.value || null) as PapelDeEndereco | null,
                        })
                      }
                    >
                      <option value="">Outro endereço</option>
                      <option value="residencial">O mesmo do residencial</option>
                      <option value="empresa">O mesmo da empresa</option>
                    </select>
                  </label>
                ) : null}
                {!aponta ? (
                  <>
                    <label className="grid gap-1 text-xs md:col-span-2">
                      CEP
                      <Input
                        value={item.cep ?? ""}
                        placeholder="Opcional"
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { cep: e.target.value })}
                      />
                    </label>
                    <div className="flex items-end md:col-span-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!podeEditar || buscandoCep === papel}
                        onClick={() => void buscarCep(papel)}
                      >
                        {buscandoCep === papel ? "Buscando…" : "Completar pelo CEP"}
                      </Button>
                    </div>
                    <label className="grid gap-1 text-xs md:col-span-4">
                      Rua
                      <Input
                        value={item.logradouro ?? ""}
                        placeholder="Opcional"
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { logradouro: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs">
                      Número
                      <Input
                        value={item.numero ?? ""}
                        placeholder="Opcional"
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { numero: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs">
                      Complemento
                      <Input
                        value={item.complemento ?? ""}
                        placeholder="Opcional"
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { complemento: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs md:col-span-2">
                      Bairro
                      <Input
                        value={item.bairro ?? ""}
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { bairro: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs md:col-span-2">
                      Cidade
                      <Input
                        value={item.cidade ?? ""}
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { cidade: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs">
                      UF
                      <Input
                        value={item.uf ?? ""}
                        maxLength={2}
                        disabled={!podeEditar}
                        onChange={(e) => editarEndereco(papel, { uf: e.target.value })}
                      />
                    </label>
                  </>
                ) : (
                  <p className="text-sm text-[var(--color-text-muted)] md:col-span-6">
                    Usa o endereço de {ROTULO_DO_ENDERECO[item.mesmo_que as PapelDeEndereco]}.
                  </p>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
            <Button type="button" variant="ghost" onClick={() => setPasso(0)}>
              Voltar
            </Button>
            <Button type="button" variant="ghost" onClick={() => setPasso(2)}>
              Pular
            </Button>
            <Button type="button" disabled={!podeEditar} onClick={() => void salvarEnderecos()}>
              Salvar endereços
            </Button>
          </div>
        </div>
      ) : null}

      {passo === 2 ? (
        <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
          <p className="text-sm text-[var(--color-text-muted)]">
            Escolha um modelo. O sistema preenche o que a ficha já tem. Você ajusta e manda
            na conversa. Esta tela não envia.
          </p>
          <div className="flex flex-wrap gap-2">
            {MODELOS_DE_PARTIDA.map((modelo) => (
              <Button
                key={modelo.nome}
                type="button"
                size="sm"
                variant="outline"
                disabled={!podeEditar}
                onClick={() => aplicarModelo(modelo.nome, modelo.corpo)}
              >
                {modelo.nome}
              </Button>
            ))}
            {modelos.map((modelo) => (
              <Button
                key={modelo.id}
                type="button"
                size="sm"
                variant="outline"
                disabled={!podeEditar}
                onClick={() => aplicarModelo(modelo.nome, modelo.corpo, modelo.id)}
              >
                {modelo.nome}
              </Button>
            ))}
          </div>
          {propostas.length > 0 ? (
            <label className="grid gap-1 text-xs">
              Já abertas
              <select
                className="h-9 rounded-md border border-[var(--color-border)] bg-transparent px-2 text-sm"
                value={propostaId ?? ""}
                onChange={(e) => {
                  const achada = propostas.find((p) => p.id === e.target.value);
                  if (!achada) return;
                  setPropostaId(achada.id);
                  setTitulo(achada.titulo ?? "");
                  setCorpo(achada.corpo);
                  setStatus(achada.status);
                }}
              >
                <option value="">Nova</option>
                {propostas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {(p.titulo || "Sem título") + " · " + p.status}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="grid gap-1 text-sm">
            Título
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Opcional" disabled={!podeEditar} />
          </label>
          <Textarea
            value={corpo}
            onChange={(e) => setCorpo(e.target.value)}
            rows={8}
            placeholder="Escreva ou escolha um modelo. Pode ficar em branco."
            disabled={!podeEditar}
          />
          <LinhasDaProposta linhas={linhas} onChange={setLinhas} podeEditar={podeEditar} />
          {faltando.length > 0 ? (
            <div className="rounded-xl bg-[var(--color-teal-bg)] p-3 text-sm">
              <p>Ainda no texto: {faltando.map((c) => `{{${c}}}`).join(", ")}</p>
              {pergunta ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => {
                    void navigator.clipboard.writeText(pergunta);
                    toast.success("Pergunta copiada. Envie você na conversa.");
                  }}
                >
                  Copiar pergunta do que falta
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!podeEditar} onClick={() => void salvarProposta("rascunho")}>
              Guardar rascunho
            </Button>
            <Button type="button" variant="outline" disabled={!podeEditar} onClick={() => void salvarProposta("pronta")}>
              Marcar pronta
            </Button>
            <Button type="button" variant="outline" disabled={!podeEditar} onClick={() => void salvarProposta("enviada")}>
              Já enviei
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!corpo}
              onClick={() => {
                void navigator.clipboard.writeText(corpo);
                toast.success("Proposta copiada.");
              }}
            >
              Copiar
            </Button>
            <Button type="button" variant="ghost" disabled={!podeEditar || !titulo.trim()} onClick={() => void guardarModelo()}>
              Salvar como modelo do time
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!podeEditar || !propostaId}
              onClick={() => void fecharPdf()}
            >
              Gerar PDF fechado
            </Button>
            {propostaId ? (
              <Button asChild type="button" variant="ghost">
                <a href={`/api/v1/contacts/${contact.id}/propostas/${propostaId}/pdf`}>Baixar PDF</a>
              </Button>
            ) : null}
          </div>
          {contact.conversa ? (
            <p className="text-sm">
              <Link href={`/app/inbox?id=${contact.conversa.id}`} className="font-medium text-[var(--moope-primary)]">
                Abrir a conversa para enviar
              </Link>
              <span className="text-[var(--color-text-muted)]"> — esta tela não manda a mensagem.</span>
            </p>
          ) : null}
          <label className="grid gap-1 text-sm">
            Ou envie um Word com as chaves, como {`{{nome}}`}
            <input
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={!podeEditar}
              className="text-sm"
              onChange={(e) => {
                const arquivo = e.target.files?.[0];
                e.target.value = "";
                if (arquivo) void enviarWord(arquivo);
              }}
            />
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            Situação atual: {status}. O texto acima é o que você ajusta. O Word preenchido e o PDF
            fechado ficam nesta ficha. Esta tela não envia a mensagem. CPF e endereço só entram
            quando alguém grava aqui.
          </p>
        </div>
      ) : null}
      <DocumentosDoCliente contactId={contact.id} podeEditar={podeEditar} />
    </section>
  );
}

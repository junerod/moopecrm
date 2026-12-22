"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import {
  MODULOS_DE_ACESSO,
  PRESETS,
  ROTULO_DO_MODULO,
  moduloDaEmpresaLigado,
  niveisDaFuncao,
  type ModuloDeAcesso,
  type NivelDeAcesso,
  type PresetDeAcesso,
} from "@/lib/auth/acesso";
import { CONCESSOES, ROTULO_DA_CONCESSAO, type Concessao } from "@/lib/auth/concessoes";
import { PAPEIS_HUMANOS, type Role } from "@/lib/auth/types";

interface FunilDaPessoa {
  pipeline_id: string;
  pode_ver: boolean;
  pode_atender: boolean;
}

interface Props {
  userId: string | null;
  nome: string;
  podeDelegar: boolean;
  onClose: () => void;
}

const NIVEIS: Array<{ id: NivelDeAcesso; rotulo: string }> = [
  { id: "nenhum", rotulo: "Não vê" },
  { id: "consulta", rotulo: "Só consulta" },
  { id: "opera", rotulo: "Opera" },
];

export function AcessoDoMembroDialog({ userId, nome, podeDelegar, onClose }: Props) {
  const [carregadoPara, setCarregadoPara] = useState<string | null>(null);
  const [personalizado, setPersonalizado] = useState(false);
  const [niveis, setNiveis] = useState<Partial<Record<ModuloDeAcesso, NivelDeAcesso>>>({});
  const [modulosDaEmpresa, setModulosDaEmpresa] = useState<Partial<Record<ModuloDeAcesso, boolean>>>({});
  const [escopo, setEscopo] = useState<"todos" | "escolhidos">("todos");
  const [funis, setFunis] = useState<FunilDaPessoa[]>([]);
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string }>>([]);
  const [responsavel, setResponsavel] = useState(false);
  const [papel, setPapel] = useState<Role | null>(null);
  const [marcadas, setMarcadas] = useState<Concessao[]>([]);
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();
  const pronto = Boolean(userId) && carregadoPara === userId;

  useEffect(() => {
    if (!userId) {
      setCarregadoPara(null);
      setResponsavel(false);
      return;
    }
    let vivo = true;
    setCarregadoPara(null);
    setResponsavel(false);
    setPersonalizado(false);
    setNiveis({});
    setMarcadas([]);
    void Promise.all([
      apiClient.get<{
        data: {
          personalizado: boolean;
          funilEscopo: "todos" | "escolhidos";
          niveis: Partial<Record<ModuloDeAcesso, NivelDeAcesso>>;
          modulosDaEmpresa: Partial<Record<ModuloDeAcesso, boolean>>;
          funis: FunilDaPessoa[];
          pipelines: Array<{ id: string; name: string }>;
          eh_responsavel: boolean;
          role: Role | null;
        };
      }>(`/api/v1/team/${userId}/acesso`),
      apiClient.get<{ data: { capabilities: Concessao[] } }>(`/api/v1/team/${userId}/concessoes`),
    ])
      .then(([acesso, concessoes]) => {
        if (!vivo) return;
        const papelDaPessoa = PAPEIS_HUMANOS.includes(acesso.data.role as Role)
          ? (acesso.data.role as Role)
          : null;
        setPersonalizado(acesso.data.personalizado);
        setNiveis(
          acesso.data.personalizado || acesso.data.eh_responsavel || !papelDaPessoa
            ? acesso.data.niveis
            : { ...niveisDaFuncao(papelDaPessoa), ...acesso.data.niveis },
        );
        setModulosDaEmpresa(acesso.data.modulosDaEmpresa ?? {});
        setEscopo(acesso.data.funilEscopo);
        setFunis(acesso.data.funis);
        setPipelines(acesso.data.pipelines);
        setResponsavel(acesso.data.eh_responsavel);
        setPapel(papelDaPessoa);
        setMarcadas(concessoes.data.capabilities);
        setCarregadoPara(userId);
      })
      .catch((err) => {
        if (!vivo) return;
        showApiError(err);
        setCarregadoPara(null);
      });
    return () => {
      vivo = false;
    };
  }, [userId]);

  function aplicarPreset(preset: PresetDeAcesso) {
    if (responsavel || !pronto) return;
    if (preset === "papel") {
      setPersonalizado(false);
      setEscopo("todos");
      if (papel) setNiveis(niveisDaFuncao(papel));
      return;
    }
    setPersonalizado(true);
    setNiveis(PRESETS[preset].niveis);
  }

  function funilDe(id: string): FunilDaPessoa {
    if (responsavel) return { pipeline_id: id, pode_ver: true, pode_atender: true };
    return funis.find((f) => f.pipeline_id === id) ?? { pipeline_id: id, pode_ver: false, pode_atender: false };
  }

  function nivelMostrado(modulo: ModuloDeAcesso): NivelDeAcesso {
    if (!moduloDaEmpresaLigado({ modulosDaEmpresa }, modulo)) return "nenhum";
    if (responsavel) return "opera";
    return niveis[modulo] ?? "nenhum";
  }

  function marcarNivel(modulo: ModuloDeAcesso, nivel: NivelDeAcesso) {
    if (responsavel || !pronto) return;
    setPersonalizado(true);
    setNiveis((atual) => ({ ...atual, [modulo]: nivel }));
  }

  async function salvar() {
    if (!userId || responsavel || !pronto) return;
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/team/${userId}/acesso`, {
        personalizado,
        funil_escopo: escopo,
        niveis,
        funis: pipelines.map((p) => funilDe(p.id)),
      });
      if (podeDelegar) {
        await apiClient.patch(`/api/v1/team/${userId}/concessoes`, { capabilities: marcadas });
      }
      toast.success("Acesso gravado.");
      await queryClient.invalidateQueries({ queryKey: ["team"] });
      onClose();
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  const soLeitura = responsavel;

  return (
    <Dialog open={!!userId} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent semFechar className="flex max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Acesso de {nome}</DialogTitle>
          <DialogDescription>
            {!pronto
              ? "Carregando o acesso desta pessoa…"
              : responsavel
                ? "O responsável vê e opera tudo o que a instalação liberou. O acesso dele não é recortado."
                : "A função diz o trabalho. Aqui você diz o que esta pessoa vê, o que só consulta e o que opera. Sem recorte, vale o papel de sempre."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          {!pronto ? (
            <p className="text-sm text-muted-foreground">Carregando o acesso desta pessoa…</p>
          ) : (
            <>
              {!responsavel ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant={!personalizado ? "default" : "outline"} onClick={() => aplicarPreset("papel")}>
                    Como a função
                  </Button>
                  {(Object.keys(PRESETS) as Array<Exclude<PresetDeAcesso, "papel">>).map((chave) => (
                    <Button key={chave} type="button" size="sm" variant="outline" onClick={() => aplicarPreset(chave)}>
                      {PRESETS[chave].titulo}
                    </Button>
                  ))}
                </div>
              ) : null}

              {pronto ? (
                <>
                  {!responsavel && !personalizado ? (
                    <p className="text-sm text-muted-foreground">
                      Esta pessoa ainda segue a função. Os níveis abaixo são o que o papel já faz. Mudar um nível passa a valer o recorte.
                    </p>
                  ) : null}
                  <div className="space-y-3">
                    {MODULOS_DE_ACESSO.map((modulo) => (
                      <div key={modulo} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                        <div>
                          <p className="text-sm font-medium">{ROTULO_DO_MODULO[modulo].titulo}</p>
                          <p className="text-xs text-muted-foreground">{ROTULO_DO_MODULO[modulo].detalhe}</p>
                        </div>
                        <div className="flex gap-1">
                          {NIVEIS.map((nivel) => (
                            <Button
                              key={nivel.id}
                              type="button"
                              size="sm"
                              disabled={soLeitura}
                              variant={nivelMostrado(modulo) === nivel.id ? "default" : "outline"}
                              onClick={() => marcarNivel(modulo, nivel.id)}
                            >
                              {nivel.rotulo}
                            </Button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Funis</p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={soLeitura}
                        variant={(responsavel ? "todos" : escopo) === "todos" ? "default" : "outline"}
                        onClick={() => {
                          if (responsavel) return;
                          setPersonalizado(true);
                          setEscopo("todos");
                        }}
                      >
                        Todos os funis
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={soLeitura}
                        variant={!responsavel && escopo === "escolhidos" ? "default" : "outline"}
                        onClick={() => {
                          if (responsavel) return;
                          setPersonalizado(true);
                          setEscopo("escolhidos");
                          setFunis((atual) =>
                            atual.length > 0
                              ? atual
                              : pipelines.map((pipeline) => ({
                                  pipeline_id: pipeline.id,
                                  pode_ver: true,
                                  pode_atender: true,
                                })),
                          );
                        }}
                      >
                        Só os escolhidos
                      </Button>
                    </div>
                    {!responsavel && escopo === "escolhidos" ? (
                      <ul className="space-y-2">
                        {pipelines.map((pipeline) => {
                          const atual = funilDe(pipeline.id);
                          return (
                            <li key={pipeline.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                              <span>{pipeline.name}</span>
                              <span className="flex gap-3">
                                <label className="flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={atual.pode_ver}
                                    onChange={(e) =>
                                      setFunis((lista) => {
                                        const resto = lista.filter((f) => f.pipeline_id !== pipeline.id);
                                        return [...resto, { pipeline_id: pipeline.id, pode_ver: e.target.checked, pode_atender: e.target.checked ? atual.pode_atender : false }];
                                      })
                                    }
                                  />
                                  Vê
                                </label>
                                <label className="flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={atual.pode_atender}
                                    disabled={!atual.pode_ver}
                                    onChange={(e) =>
                                      setFunis((lista) => {
                                        const resto = lista.filter((f) => f.pipeline_id !== pipeline.id);
                                        return [...resto, { pipeline_id: pipeline.id, pode_ver: true, pode_atender: e.target.checked }];
                                      })
                                    }
                                  />
                                  Atende
                                </label>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </div>
                </>
              ) : null}

              {!responsavel ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium">O que esta pessoa também pode fazer</p>
                  {CONCESSOES.map((chave) => (
                    <label key={chave} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1"
                        disabled={!podeDelegar}
                        checked={marcadas.includes(chave)}
                        onChange={(e) =>
                          setMarcadas((atual) =>
                            e.target.checked ? [...atual, chave] : atual.filter((item) => item !== chave),
                          )
                        }
                      />
                      <span>
                        <span className="font-medium">{ROTULO_DA_CONCESSAO[chave].titulo}</span>
                        <span className="mt-0.5 block text-muted-foreground">
                          {ROTULO_DA_CONCESSAO[chave].detalhe}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        <DialogFooter className="border-t border-border/70 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            {responsavel && pronto ? "Fechar" : "Cancelar"}
          </Button>
          {pronto && !responsavel ? (
            <Button type="button" onClick={() => void salvar()} disabled={pending}>
              {pending ? "Salvando…" : "Salvar acesso"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

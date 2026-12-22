"use client";

import { useEffect, useState } from "react";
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
  type ModuloDeAcesso,
  type NivelDeAcesso,
  type PresetDeAcesso,
} from "@/lib/auth/acesso";

interface FunilDaPessoa {
  pipeline_id: string;
  pode_ver: boolean;
  pode_atender: boolean;
}

interface Props {
  userId: string | null;
  nome: string;
  onClose: () => void;
}

const NIVEIS: Array<{ id: NivelDeAcesso; rotulo: string }> = [
  { id: "nenhum", rotulo: "Não vê" },
  { id: "consulta", rotulo: "Só consulta" },
  { id: "opera", rotulo: "Opera" },
];

export function AcessoDoMembroDialog({ userId, nome, onClose }: Props) {
  const [personalizado, setPersonalizado] = useState(false);
  const [niveis, setNiveis] = useState<Partial<Record<ModuloDeAcesso, NivelDeAcesso>>>({});
  const [escopo, setEscopo] = useState<"todos" | "escolhidos">("todos");
  const [funis, setFunis] = useState<FunilDaPessoa[]>([]);
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string }>>([]);
  const [responsavel, setResponsavel] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    void apiClient
      .get<{
        data: {
          personalizado: boolean;
          funilEscopo: "todos" | "escolhidos";
          niveis: Partial<Record<ModuloDeAcesso, NivelDeAcesso>>;
          funis: FunilDaPessoa[];
          pipelines: Array<{ id: string; name: string }>;
          eh_responsavel: boolean;
        };
      }>(`/api/v1/team/${userId}/acesso`)
      .then((res) => {
        if (!vivo) return;
        setPersonalizado(res.data.personalizado);
        setNiveis(res.data.niveis);
        setEscopo(res.data.funilEscopo);
        setFunis(res.data.funis);
        setPipelines(res.data.pipelines);
        setResponsavel(res.data.eh_responsavel);
      })
      .catch((err) => showApiError(err));
    return () => {
      vivo = false;
    };
  }, [userId]);

  function aplicarPreset(preset: PresetDeAcesso) {
    if (preset === "papel") {
      setPersonalizado(false);
      setEscopo("todos");
      return;
    }
    setPersonalizado(true);
    setNiveis(PRESETS[preset].niveis);
  }

  function funilDe(id: string): FunilDaPessoa {
    return funis.find((f) => f.pipeline_id === id) ?? { pipeline_id: id, pode_ver: false, pode_atender: false };
  }

  async function salvar() {
    if (!userId) return;
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/team/${userId}/acesso`, {
        personalizado,
        funil_escopo: escopo,
        niveis,
        funis: pipelines.map((p) => funilDe(p.id)),
      });
      toast.success("Acesso gravado.");
      onClose();
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={!!userId} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Acesso de {nome}</DialogTitle>
          <DialogDescription>
            A função diz o trabalho. Aqui você diz o que esta pessoa vê, o que só consulta e o que opera.
            Sem recorte, vale o papel de sempre.
          </DialogDescription>
        </DialogHeader>

        {responsavel ? (
          <p className="text-sm text-muted-foreground">
            O responsável da empresa vê e opera tudo o que a instalação liberou. O acesso dele não é recortado.
          </p>
        ) : (
          <div className="space-y-5">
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

            {personalizado ? (
              <>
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
                            variant={(niveis[modulo] ?? "nenhum") === nivel.id ? "default" : "outline"}
                            onClick={() => setNiveis((atual) => ({ ...atual, [modulo]: nivel.id }))}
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
                    <Button type="button" size="sm" variant={escopo === "todos" ? "default" : "outline"} onClick={() => setEscopo("todos")}>
                      Todos os funis
                    </Button>
                    <Button type="button" size="sm" variant={escopo === "escolhidos" ? "default" : "outline"} onClick={() => setEscopo("escolhidos")}>
                      Só os escolhidos
                    </Button>
                  </div>
                  {escopo === "escolhidos" ? (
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
            ) : (
              <p className="text-sm text-muted-foreground">
                Esta pessoa segue a função: o que o papel já abre continua aberto.
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          {!responsavel ? (
            <Button type="button" onClick={() => void salvar()} disabled={pending}>
              {pending ? "Salvando…" : "Salvar acesso"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

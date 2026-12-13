"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { apiClient } from "@/lib/api/client";
import { ROLE_RANK } from "@/lib/auth/types";
import { FRASES_PADRAO_ABERTURA } from "@/lib/inbox/abertura-ligacao";

type Vista = {
  ligada: boolean;
  frases: string[];
  teto_por_hora: number;
  intervalo_minutos: number;
  janela_inicio: number;
  janela_fim: number;
};

/**
 * O interruptor e as cinco frases ficam na própria aba. Salvar não envia
 * WhatsApp. Quem vê a lista e não é gerente só lê se está ligado.
 */
export function ConfiguracaoAberturaLigacao() {
  const { activeOrg } = useAuth();
  const pode =
    activeOrg != null && ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;
  const [vista, setVista] = useState<Vista | null>(null);
  const [ligada, setLigada] = useState(false);
  const [frases, setFrases] = useState<string[]>([...FRASES_PADRAO_ABERTURA]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiClient
      .get<{ data: Vista }>("/api/v1/settings/ligacoes")
      .then((res) => {
        if (!vivo) return;
        setVista(res.data);
        setLigada(res.data.ligada);
        setFrases(cinco(res.data.frases));
      })
      .catch(() => {
        if (vivo) setErro("Não foi possível ler a abertura automática.");
      });
    return () => {
      vivo = false;
    };
  }, []);

  async function salvar() {
    const uteis = frases.map((f) => f.trim()).filter((f) => f.length > 0);
    const payload = uteis.length > 0 ? uteis : [...FRASES_PADRAO_ABERTURA];
    setSalvando(true);
    setErro(null);
    try {
      const res = await apiClient.patch<{ data: Vista }>("/api/v1/settings/ligacoes", {
        ligada,
        frases: payload,
      });
      setVista(res.data);
      setLigada(res.data.ligada);
      setFrases(cinco(res.data.frases));
    } catch {
      setErro("Não salvou. Confira as frases: até cinco, sem link.");
    } finally {
      setSalvando(false);
    }
  }

  if (erro && !vista) {
    return <p className="text-xs text-muted-foreground">{erro}</p>;
  }
  if (!vista) {
    return <p className="text-xs text-muted-foreground">Lendo a abertura automática…</p>;
  }

  const estado = vista.ligada ? "ligada" : "desligada";
  return (
    <div className="space-y-2" data-testid="config-abertura-ligacao">
      <p className="text-xs leading-5 text-muted-foreground">
        Abertura automática {estado}. No máximo {vista.teto_por_hora} por hora, uma a cada{" "}
        {vista.intervalo_minutos} minutos, entre {vista.janela_inicio}h e {vista.janela_fim}h.
        Quem ficou nesta lista não recebeu a frase.
      </p>
      {pode && (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-[var(--color-text)]">
            Frases da abertura automática
          </summary>
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Ligar manda uma frase por número, e só na ligação que ninguém atendeu.
              </p>
              <Switch
                checked={ligada}
                onCheckedChange={setLigada}
                aria-label="Abertura automática da ligação perdida"
                data-testid="interruptor-abertura-ligacao"
              />
            </div>
            {frases.map((frase, i) => (
              <Input
                key={i}
                value={frase}
                maxLength={180}
                aria-label={`Frase ${i + 1} da abertura`}
                onChange={(e) => {
                  const next = [...frases];
                  next[i] = e.target.value;
                  setFrases(next);
                }}
              />
            ))}
            {erro && <p className="text-xs text-red-600">{erro}</p>}
            <Button type="button" size="sm" variant="outline" disabled={salvando} onClick={salvar}>
              {salvando ? "Salvando…" : "Salvar abertura"}
            </Button>
          </div>
        </details>
      )}
    </div>
  );
}

function cinco(frases: string[]): string[] {
  const base = frases.slice(0, 5);
  while (base.length < 5) base.push(FRASES_PADRAO_ABERTURA[base.length] ?? "");
  return base;
}

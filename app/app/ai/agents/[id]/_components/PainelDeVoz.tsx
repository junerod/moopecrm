"use client";

import * as React from "react";
import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  Check,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  PRESETS_DE_ENTONACAO,
  lerConfigVoz,
  vozPadraoDoGenero,
  vozesDoGenero,
  type AgentVoiceConfig,
  type GeneroDeVoz,
  type ModoDeVoz,
  type PresetDeEntonacao,
  type RegraParaValores,
  type VozOpenAiId,
} from "@/lib/ai/voice/config";
import { saveAgentVoiceConfigAction } from "../_actions";

interface Props {
  agentId: string;
  agentConfig: Record<string, unknown> | null | undefined;
  audiosUsadosNoMes: number;
  temChaveOpenAi: boolean;
  readOnly?: boolean;
}

const FRASES_DE_EXEMPLO: ReadonlyArray<{ label: string; texto: string }> = [
  {
    label: "Boas-vindas",
    texto:
      "Oi! Tudo bem? Acabei de ver sua mensagem por aqui. Me conta rapidinho o que você está procurando que eu já separo as melhores opções pra você!",
  },
  {
    label: "Valores em R$",
    texto:
      "Fechei a simulação pra você: o plano completo fica em R$ 1.290,00 à vista ou em até 10x sem juros. Quer que eu te mande os detalhes por escrito também?",
  },
  {
    label: "Agendamento",
    texto:
      "Perfeito! Posso deixar reservado pra dia 18/05 às 14h30 com a nossa equipe. Fica bom esse horário pra você?",
  },
];

const MODOS_DE_ENTREGA: ReadonlyArray<{
  id: ModoDeVoz;
  titulo: string;
  descricao: string;
  recomendado?: boolean;
}> = [
  {
    id: "inteligente",
    titulo: "Inteligente",
    descricao:
      "Espelha cliente que envia áudio e responde em voz em conversas naturais e acolhedoras.",
    recomendado: true,
  },
  {
    id: "espelhar_cliente",
    titulo: "Espelhar cliente",
    descricao:
      "Só envia nota de voz quando a última mensagem do cliente também foi um áudio.",
  },
  {
    id: "sempre_audio",
    titulo: "Sempre em áudio",
    descricao:
      "Prioriza nota de voz em quase todas as respostas, respeitando as travas de segurança.",
  },
  {
    id: "somente_texto",
    titulo: "Somente texto",
    descricao:
      "Mantém as respostas por escrito mesmo com o estúdio configurado.",
  },
];

const REGRAS_DE_VALORES: ReadonlyArray<{
  id: RegraParaValores;
  titulo: string;
  descricao: string;
  recomendado?: boolean;
}> = [
  {
    id: "combo",
    titulo: "Texto + áudio complementar",
    descricao:
      "Manda preços, cotações, Pix e links certinhos por escrito e completa com uma nota de voz curta.",
    recomendado: true,
  },
  {
    id: "somente_texto",
    titulo: "Somente texto",
    descricao:
      "Sempre que houver valores, links ou listas longas, responde apenas por escrito.",
  },
  {
    id: "audio_e_texto",
    titulo: "Áudio e texto completos",
    descricao:
      "Envia a mensagem em áudio e também envia o texto completo logo em seguida.",
  },
];

export function PainelDeVoz({
  agentId,
  agentConfig,
  audiosUsadosNoMes,
  temChaveOpenAi,
  readOnly = false,
}: Props) {
  const initialConfig = React.useMemo(
    () => lerConfigVoz(agentConfig),
    [agentConfig],
  );

  const [config, setConfig] = React.useState<AgentVoiceConfig>(initialConfig);
  const [savedSnapshot, setSavedSnapshot] = React.useState<string>(() =>
    JSON.stringify(initialConfig),
  );
  const [saving, setSaving] = React.useState(false);

  // Dicionário de pronúncia
  const [novoEscrito, setNovoEscrito] = React.useState("");
  const [novoFalar, setNovoFalar] = React.useState("");

  // Estúdio de prévia ao vivo
  const [textoTeste, setTextoTeste] = React.useState(
    FRASES_DE_EXEMPLO[0]?.texto ?? "",
  );
  const [gerandoPrevia, setGerandoPrevia] = React.useState(false);
  const [vozEmPrevia, setVozEmPrevia] = React.useState<VozOpenAiId | null>(null);
  const [audioUrl, setAudioUrl] = React.useState<string | null>(null);
  const [textoNormalizado, setTextoNormalizado] = React.useState<string | null>(
    null,
  );
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const isDirty = JSON.stringify(config) !== savedSnapshot;
  const vozesVisiveis = React.useMemo(
    () => vozesDoGenero(config.genero),
    [config.genero],
  );

  function atualizar<K extends keyof AgentVoiceConfig>(
    campo: K,
    valor: AgentVoiceConfig[K],
  ) {
    setConfig((prev) => ({ ...prev, [campo]: valor }));
  }

  function trocarGenero(genero: GeneroDeVoz) {
    const lista = vozesDoGenero(genero);
    const jaPertence = lista.some((v) => v.id === config.voice);
    setConfig((prev) => ({
      ...prev,
      genero,
      voice: jaPertence ? prev.voice : vozPadraoDoGenero(genero),
    }));
  }

  function adicionarPronuncia() {
    const escrito = novoEscrito.trim();
    const falar = novoFalar.trim();
    if (!escrito || !falar) {
      toast.error("Preencha como se escreve e como deve ser pronunciado.");
      return;
    }
    if (config.dicionario_pronuncia.length >= 50) {
      toast.error("Limite de 50 termos no dicionário de pronúncia.");
      return;
    }
    const jaExiste = config.dicionario_pronuncia.some(
      (item) => item.escrito.toLowerCase() === escrito.toLowerCase(),
    );
    const proximaLista = jaExiste
      ? config.dicionario_pronuncia.map((item) =>
          item.escrito.toLowerCase() === escrito.toLowerCase()
            ? { escrito, falar }
            : item,
        )
      : [...config.dicionario_pronuncia, { escrito, falar }];

    atualizar("dicionario_pronuncia", proximaLista);
    setNovoEscrito("");
    setNovoFalar("");
  }

  function removerPronuncia(indice: number) {
    atualizar(
      "dicionario_pronuncia",
      config.dicionario_pronuncia.filter((_, i) => i !== indice),
    );
  }

  async function gerarPrevia(vozOverride?: VozOpenAiId) {
    const frase = textoTeste.trim();
    if (frase.length < 3) {
      toast.error("Digite uma frase de pelo menos 3 caracteres para ouvir.");
      return;
    }
    const vozEscolhida = vozOverride ?? config.voice;
    setGerandoPrevia(true);
    setVozEmPrevia(vozEscolhida);
    try {
      const res = await fetch(`/api/v1/ai/agents/${agentId}/voice/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto: frase,
          voice: vozEscolhida,
          velocidade: config.velocidade,
          entonacao: config.entonacao,
          instrucoes_extras: config.instrucoes_extras,
          dicionario_pronuncia: config.dicionario_pronuncia,
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        toast.error(
          errBody?.error?.message ?? "Não foi possível gerar a prévia de áudio.",
        );
        return;
      }

      const normalizedHeader = res.headers.get("X-Voice-Normalized-Text");
      const blob = await res.blob();
      const nextUrl = URL.createObjectURL(blob);

      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setTextoNormalizado(
        normalizedHeader ? decodeURIComponent(normalizedHeader) : null,
      );

      requestAnimationFrame(() => {
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          void el.play().catch(() => {});
        }
      });
    } catch {
      toast.error("Erro de conexão ao gerar a prévia de áudio.");
    } finally {
      setGerandoPrevia(false);
      setVozEmPrevia(null);
    }
  }

  async function salvar() {
    if (readOnly) return;
    setSaving(true);
    try {
      const res = await saveAgentVoiceConfigAction(agentId, config);
      if (!res.ok || !res.data) {
        toast.error(
          res.ok ? "Resposta inesperada ao salvar." : (res.message ?? "Não foi possível salvar a configuração de voz."),
        );
        return;
      }
      setConfig(res.data.voice);
      setSavedSnapshot(JSON.stringify(res.data.voice));
      toast.success("Configurações de voz salvas com sucesso.");
    } finally {
      setSaving(false);
    }
  }

  const limiteMensalTexto =
    config.limite_mensal_audios > 0
      ? `${audiosUsadosNoMes} / ${config.limite_mensal_audios} áudios no mês`
      : `${audiosUsadosNoMes} áudios no mês (sem teto)`;

  return (
    <div className="flex flex-col gap-5 pb-10">
      {/* Cabeçalho / status geral */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <AudioLines className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">
                  Voz de resposta por IA
                </h2>
                <Badge variant={config.enabled ? "default" : "secondary"}>
                  {config.enabled ? "Ativa" : "Desligada"}
                </Badge>
                <Badge variant="outline" className="font-normal">
                  {limiteMensalTexto}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Permite que o assistente responda com notas de voz naturais em
                português no WhatsApp, preservando texto estruturado para
                valores, links e cotações.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <Label
              htmlFor="voice-enabled-switch"
              className="text-sm font-medium"
            >
              {config.enabled ? "Ligada" : "Desligada"}
            </Label>
            <Switch
              id="voice-enabled-switch"
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(checked) => {
                setConfig((prev) => ({
                  ...prev,
                  enabled: checked,
                  modo:
                    checked && prev.modo === "somente_texto"
                      ? "inteligente"
                      : prev.modo,
                }));
              }}
            />
          </div>
        </div>

        {!temChaveOpenAi && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">
                Chave da OpenAI ainda não detectada nesta organização
              </p>
              <p className="text-xs opacity-90">
                A síntese de voz natural usa a API de áudio da OpenAI
                (gpt-4o-mini-tts). Cadastre uma chave em{" "}
                <Link
                  href="/app/ai/credentials"
                  className="font-medium underline underline-offset-2"
                >
                  Credenciais de IA
                </Link>{" "}
                ou defina <code className="font-mono">OPENAI_API_KEY</code> no
                servidor. Enquanto não houver chave, o assistente responde
                normalmente em texto sem erros.
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* Seção 1: Identidade vocal */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold">1. Identidade vocal</h3>
            <p className="text-xs text-muted-foreground">
              Escolha o gênero, o timbre da voz e a entonação da conversa.
            </p>
          </div>

          <div
            className="inline-flex rounded-lg border bg-muted/40 p-1"
            role="group"
            aria-label="Gênero da voz"
          >
            {(["feminina", "masculina"] as const).map((g) => {
              const ativo = config.genero === g;
              return (
                <button
                  key={g}
                  type="button"
                  disabled={readOnly}
                  onClick={() => trocarGenero(g)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    ativo
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {g === "feminina" ? "Voz feminina" : "Voz masculina"}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grade de vozes do gênero */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vozesVisiveis.map((voz) => {
            const selecionada = config.voice === voz.id;
            const tocandoEsta = gerandoPrevia && vozEmPrevia === voz.id;
            return (
              <div
                key={voz.id}
                role="button"
                tabIndex={readOnly ? -1 : 0}
                onClick={() => {
                  if (!readOnly) atualizar("voice", voz.id);
                }}
                onKeyDown={(e) => {
                  if (!readOnly && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    atualizar("voice", voz.id);
                  }
                }}
                className={`group flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  selecionada
                    ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                    : "border-border hover:border-primary/40 hover:bg-muted/30"
                } ${readOnly ? "cursor-default opacity-80" : "cursor-pointer"}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold">{voz.nome}</span>
                      {voz.recomendada && (
                        <Badge
                          variant="secondary"
                          className="h-5 px-1.5 text-[10px] font-medium"
                        >
                          Recomendada
                        </Badge>
                      )}
                    </div>
                    {selecionada && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {voz.perfil}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {voz.id}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-xs"
                    disabled={gerandoPrevia || !temChaveOpenAi}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!readOnly) atualizar("voice", voz.id);
                      void gerarPrevia(voz.id);
                    }}
                  >
                    {tocandoEsta ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Ouvir
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Entonação */}
        <div className="space-y-2.5 pt-2">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Estilo e entonação
          </Label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PRESETS_DE_ENTONACAO.map((preset) => {
              const ativo = config.entonacao === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={readOnly}
                  onClick={() =>
                    atualizar("entonacao", preset.id as PresetDeEntonacao)
                  }
                  className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                    ativo
                      ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                      : "border-border hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{preset.rotulo}</span>
                    {ativo && <Check className="h-4 w-4 text-primary" />}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {preset.resumo}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Velocidade + instruções extras */}
        <div className="grid gap-5 pt-2 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="voice-speed">Velocidade da fala</Label>
              <Badge variant="outline" className="font-mono text-xs">
                {config.velocidade.toFixed(2)}×
              </Badge>
            </div>
            <input
              id="voice-speed"
              type="range"
              min={0.85}
              max={1.2}
              step={0.01}
              disabled={readOnly}
              value={config.velocidade}
              onChange={(e) =>
                atualizar("velocidade", Number(e.target.value))
              }
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>0.85× Mais calma</span>
              <span>1.02× Natural</span>
              <span>1.20× Mais ágil</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="voice-extra-instructions">
              Ajuste fino de estilo (opcional)
            </Label>
            <Input
              id="voice-extra-instructions"
              disabled={readOnly}
              maxLength={400}
              value={config.instrucoes_extras}
              onChange={(e) => atualizar("instrucoes_extras", e.target.value)}
              placeholder="Ex.: Fale com leve sorriso, pausas curtas e tom de consultora brasileira."
            />
            <p className="text-[11px] text-muted-foreground">
              Orientações de tom enviadas junto ao modelo de voz.
            </p>
          </div>
        </div>
      </Card>

      {/* Seção 2: Maestro de Entrega */}
      <Card className="p-5 space-y-5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <h3 className="text-sm font-semibold">
              2. Maestro de entrega (quando usar áudio ou texto)
            </h3>
            <p className="text-xs text-muted-foreground">
              O sistema sempre respeita se o cliente disser que não pode ouvir
              áudio no momento e cai automaticamente para texto se o provedor de
              voz falhar.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {MODOS_DE_ENTREGA.map((m) => {
            const ativo = config.modo === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={readOnly}
                onClick={() => atualizar("modo", m.id)}
                className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                  ativo
                    ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                    : "border-border hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium">{m.titulo}</span>
                    {m.recomendado && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                        Recomendado
                      </Badge>
                    )}
                  </div>
                  {ativo && <Check className="h-4 w-4 text-primary" />}
                </div>
                <span className="text-xs text-muted-foreground">
                  {m.descricao}
                </span>
              </button>
            );
          })}
        </div>

        {/* Regra para valores e links */}
        <div className="space-y-2.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Quando a resposta tiver valores (R$), Pix, boleto, links ou listas
          </Label>
          <div className="grid gap-2.5 lg:grid-cols-3">
            {REGRAS_DE_VALORES.map((regra) => {
              const ativo = config.regra_valores === regra.id;
              return (
                <button
                  key={regra.id}
                  type="button"
                  disabled={readOnly}
                  onClick={() => atualizar("regra_valores", regra.id)}
                  className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                    ativo
                      ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                      : "border-border hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold">{regra.titulo}</span>
                    {ativo && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    )}
                  </div>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {regra.descricao}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transcrição e limites */}
        <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 lg:grid-cols-3">
          <div className="flex items-start justify-between gap-3 lg:col-span-1">
            <div className="space-y-0.5">
              <Label htmlFor="voice-send-transcript" className="text-xs font-semibold">
                Enviar texto junto ao áudio
              </Label>
              <p className="text-[11px] text-muted-foreground">
                A transcrição já fica salva na Inbox do CRM. Ligue só se quiser
                enviar o texto também para o cliente no WhatsApp.
              </p>
            </div>
            <Switch
              id="voice-send-transcript"
              checked={config.enviar_transcricao_junto}
              disabled={readOnly}
              onCheckedChange={(v) => atualizar("enviar_transcricao_junto", v)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="voice-max-chars" className="text-xs font-semibold">
              Limite de caracteres por áudio
            </Label>
            <Input
              id="voice-max-chars"
              type="number"
              min={120}
              max={1200}
              step={20}
              disabled={readOnly}
              value={config.max_chars_audio}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n)) {
                  atualizar("max_chars_audio", Math.min(1200, Math.max(120, n)));
                }
              }}
            />
            <p className="text-[11px] text-muted-foreground">
              Acima disso, o assistente responde em texto (evita áudios longos).
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="voice-monthly-cap" className="text-xs font-semibold">
              Teto mensal de áudios (0 = livre)
            </Label>
            <Input
              id="voice-monthly-cap"
              type="number"
              min={0}
              max={50000}
              step={50}
              disabled={readOnly}
              value={config.limite_mensal_audios}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n)) {
                  atualizar(
                    "limite_mensal_audios",
                    Math.min(50000, Math.max(0, Math.floor(n))),
                  );
                }
              }}
            />
            <p className="text-[11px] text-muted-foreground">
              Ao atingir o teto no mês, as respostas seguem em texto.
            </p>
          </div>
        </div>
      </Card>

      {/* Seção 3: Dicionário de pronúncia */}
      <Card className="p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <h3 className="text-sm font-semibold">
              3. Dicionário de pronúncia da empresa
            </h3>
            <p className="text-xs text-muted-foreground">
              Ensine como pronunciar o nome da sua empresa, marcas, siglas ou
              produtos (ex.: escreva <span className="font-mono">FIPE</span> e
              como falar <span className="font-mono">Fípe</span>).
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Como aparece escrito (ex.: CRM)"
              value={novoEscrito}
              maxLength={80}
              onChange={(e) => setNovoEscrito(e.target.value)}
            />
            <Input
              placeholder="Como falar (ex.: Cê Érre Ême)"
              value={novoFalar}
              maxLength={120}
              onChange={(e) => setNovoFalar(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarPronuncia();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0 gap-1.5"
              onClick={adicionarPronuncia}
            >
              <Plus className="h-4 w-4" />
              Adicionar
            </Button>
          </div>
        )}

        {config.dicionario_pronuncia.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {config.dicionario_pronuncia.map((entry, idx) => (
              <div
                key={`${entry.escrito}-${idx}`}
                className="inline-flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-xs"
              >
                <span className="font-mono font-medium">{entry.escrito}</span>
                <span className="text-muted-foreground">→</span>
                <span>{entry.falar}</span>
                {!readOnly && (
                  <button
                    type="button"
                    aria-label={`Remover pronúncia de ${entry.escrito}`}
                    onClick={() => removerPronuncia(idx)}
                    className="ml-1 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Nenhum termo cadastrado ainda. Valores em reais, datas, horários e
            abreviações comuns já são convertidos automaticamente.
          </p>
        )}
      </Card>

      {/* Seção 4: Estúdio de Teste ao Vivo */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <h3 className="text-sm font-semibold">
                4. Estúdio de teste ao vivo
              </h3>
              <p className="text-xs text-muted-foreground">
                Ouça exatamente como o cliente receberá a nota de voz antes de
                salvar. Nada é enviado ao WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FRASES_DE_EXEMPLO.map((ex) => (
              <Button
                key={ex.label}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setTextoTeste(ex.texto)}
              >
                {ex.label}
              </Button>
            ))}
          </div>
        </div>

        <Textarea
          rows={3}
          maxLength={500}
          value={textoTeste}
          onChange={(e) => setTextoTeste(e.target.value)}
          placeholder="Digite uma frase de atendimento para ouvir com a voz escolhida..."
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="secondary"
            className="gap-2"
            disabled={gerandoPrevia || !temChaveOpenAi}
            onClick={() => void gerarPrevia()}
          >
            {gerandoPrevia ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            {gerandoPrevia ? "Gerando áudio..." : "Gerar e ouvir prévia"}
          </Button>

          {audioUrl && (
            <audio
              ref={audioRef}
              controls
              src={audioUrl}
              className="h-10 w-full max-w-md"
            />
          )}
        </div>

        {textoNormalizado && (
          <div className="rounded-lg border bg-muted/30 p-3 text-xs">
            <span className="font-semibold text-muted-foreground">
              Como o normalizador preparou a fala:
            </span>{" "}
            <span className="text-foreground">{textoNormalizado}</span>
          </div>
        )}
      </Card>

      {/* Barra de ações */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              className="gap-1.5"
              onClick={() => setConfig(initialConfig)}
            >
              <RotateCcw className="h-4 w-4" />
              Descartar alterações
            </Button>
          )}
          <Button
            type="button"
            disabled={saving || !isDirty}
            className="gap-2"
            onClick={() => void salvar()}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? "Salvando..." : "Salvar configurações de voz"}
          </Button>
        </div>
      )}
    </div>
  );
}

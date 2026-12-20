import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  ehFraseQuandoATravaBarra,
  fraseQuandoATravaBarra,
} from "@/lib/agent-engine/guardrails/frase-quando-a-trava-barra";
import {
  HORAS_MAXIMAS_DE_ESPERA,
  HORAS_SEM_RESPOSTA_HUMANA,
} from "@/lib/inbox/devolver-a-ia-sem-resposta-humana";

const RAIZ = process.cwd();

function ler(rel: string): string {
  return readFileSync(path.join(RAIZ, rel), "utf8");
}

describe("ajustes da Absoluta antes do Natal", () => {
  it("bloco de datas não fala quando já existe assistente publicado", () => {
    const consulta = ler("lib/followup/consulta-gestao.ts");
    expect(consulta).toMatch(/empresaTemAssistentePublicadoNoCliente/);
    expect(consulta).toMatch(/fonte === "disponibilidade"/);
  });

  it("frase de espera antiga continua reconhecida, mas o turno não a envia", () => {
    const frase = fraseQuandoATravaBarra("lead-1");
    expect(ehFraseQuandoATravaBarra(frase)).toBe(true);
    expect(ehFraseQuandoATravaBarra("oi")).toBe(false);
    const turno = ler("lib/agent-engine/agent/inbound-turn.ts");
    expect(turno).not.toMatch(/enviarFraseQuandoATravaBarra/);
  });

  it("trava de conteúdo manda o rascunho; a equipe só entra se ainda assim nada saiu", () => {
    const turno = ler("lib/agent-engine/agent/inbound-turn.ts");
    expect(turno).toMatch(/rascunhoBarrado = body/);
    expect(turno).toMatch(/rascunho enviado no fim do turno/);
    expect(turno).toMatch(/A trava barrou a resposta da IA/);
    expect(turno).toMatch(/reason: 'trava_de_conteudo'/);
  });

  it("classificador e jailbreak não derrubam o turno", () => {
    const turno = ler("lib/agent-engine/agent/inbound-turn.ts");
    expect(turno).toMatch(/stage-classifier falhou — o turno segue sem a dica/);
    expect(turno).toMatch(/jailbreak-detect falhou — o turno segue/);
  });

  it("histórico recente sem resposta acorda o atendimento", () => {
    const ingest = ler("lib/waha/ingest.ts");
    expect(ingest).toMatch(/acordarHistoricoSemResposta/);
    const regra = ler("lib/waha/historico-sem-resposta.ts");
    expect(regra).toMatch(/waha_historico_recente/);
    expect(regra).toMatch(/HISTORICO_SEM_RESPOSTA_MS = 6 \* 60 \* 60 \* 1000/);
  });

  it("conversa sem resposta humana volta para a IA em 2 horas", () => {
    expect(HORAS_SEM_RESPOSTA_HUMANA).toBe(2);
    expect(HORAS_MAXIMAS_DE_ESPERA).toBe(24);
    const regra = ler("lib/inbox/devolver-a-ia-sem-resposta-humana.ts");
    expect(regra).toMatch(/HORAS_MAXIMAS_DE_ESPERA/);
    expect(regra).toMatch(/bot_silenced_until/);
    const cron = ler("docker/scheduler/entrypoint.sh");
    expect(cron).toMatch(/devolve-a-ia-sem-resposta/);
  });
});

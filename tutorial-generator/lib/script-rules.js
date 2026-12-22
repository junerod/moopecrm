import { log } from "./log.js";

/** Frase única de encerramento — só no último step com fala. */
export const CLOSING_PHRASE =
  "Se ainda tiver alguma dúvida, entre em contato com o suporte MOOPE.";

export const CLOSING_TTS_INSTRUCTIONS =
  "Esta é a última frase da apresentação. Tom de encerramento: calmo, conclusivo, a voz desce no final. Não soe como se a frase fosse continuar.";

export function isDialogSelector(sel) {
  return /dialog|modal|overlay|vinc-veic|wa-dialog|view-inv-demo|view-inv-card|ger-loc-dialog|ger-loc-form|det-ctr-encerrar|whats-new/i.test(String(sel || ""));
}

export function isNavStep(step) {
  const action = String(step?.action || "").trim();
  if (action === "goto" || action === "gotoFromInput" || action === "gotoRemembered") return true;
  if (action === "closeDialog") return true;
  /* eval = helper na tela já pintada (mapa, clique). Não é troca de rota. */
  if (action !== "click") return false;
  if (isDialogSelector(step.waitFor || step.selectorDest)) return false;
  if (step.expectNav === true || step.holdNav === true || step.advance === true) return true;
  return /href=/i.test(String(step.selector || ""));
}

/** Sem fala = executa no fim da fala anterior, nunca em paralelo com voz do destino. */
export function isSilentChainStep(step) {
  return !String(step?.narration || "").trim();
}

export function collectTutorialUrls(tutorial) {
  const urls = new Set();
  const start = tutorial.startUrl || "/dashboard";
  urls.add(start);
  for (const step of tutorial.steps || []) {
    if (step?.url) urls.add(String(step.url));
    const m = String(step?.selector || "").match(/href=['"]([^'"]+)['"]/);
    if (m?.[1]) urls.add(m[1]);
  }
  return [...urls].filter((u) => !/\/public\//i.test(String(u)));
}

/**
 * Navegação nunca leva fala. Garante silêncio + orçamento de tempo.
 */
export function normalizeTutorial(tutorial) {
  const steps = (tutorial.steps || []).map((step, i) => {
    let s = { ...step };
    if (s.holdNav && isDialogSelector(s.waitFor || s.selectorDest || s.selector)) {
      log("SCRIPT", `STEP ${i + 1} "${s.label}": holdNav removido — popup não pode freeze (tela preta)`);
      s.holdNav = false;
    }
    if (s.phoneFrame && /previewinvestidor|view-inv|detalheinvestidor|previewlocatario|view-loc/i.test(String(s.url || s.selector || ""))) {
      log("SCRIPT", `STEP ${i + 1} "${s.label}": phoneFrame removido — portal do investidor é desktop`);
      s.phoneFrame = false;
    }
    if (!isNavStep(s)) return s;
    const n = String(s.narration || "").trim();
    const durationMs = Math.max(3600, Number(s.durationMs) || 0, Number(s.postPauseMs) || 0);
    if (n) {
      log("SCRIPT", `STEP ${i + 1} "${s.label || s.action}": fala removida — navega em silêncio`);
    }
    return { ...s, narration: "", durationMs, prePauseMs: Number(s.prePauseMs) || 80, postPauseMs: 200 };
  });
  return { ...tutorial, steps: steps.filter((s) => String(s.action || "") !== "phoneFrame") };
}

export function assertScriptRules(tutorial) {
  const issues = [];
  const steps = tutorial.steps || [];
  const speechIdx = [];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const action = String(step.action || "").trim();
    const n = String(step.narration || "").trim();
    if (isNavStep(step) && n) {
      issues.push(
        `STEP ${i + 1} "${step.label}": clique/goto que muda de tela não pode ter narração. Fale no step seguinte, já na tela destino.`
      );
    }
    if (action === "goto" && !step.selector && !step.waitFor) {
      issues.push(
        `STEP ${i + 1} "${step.label}": goto exige selector (ou waitFor) do destino já pintado. Sem isso a voz fala no branco.`
      );
    }
    if (step.holdNav && isDialogSelector(step.waitFor || step.selectorDest || step.selector)) {
      issues.push(
        `STEP ${i + 1} "${step.label}": holdNav em popup = tela preta. Abra o diálogo sem hold; feche com closeDialog.`
      );
    }
    if (
      (step.phoneFrame || action === "phoneFrame") &&
      /previewinvestidor|view-inv|gestao-investidor|previewlocatario|view-loc/i.test(`${step.url || ""} ${step.selector || ""} ${tutorial.id || ""}`)
    ) {
      issues.push(
        `STEP ${i + 1} "${step.label}": portal do investidor é desktop (computador ou celular). Sem phoneFrame.`
      );
    }
    if (n) speechIdx.push(i);
    if (/rodrigo|teixeira/i.test(n)) {
      issues.push(`STEP ${i + 1} "${step.label}": narração não pode citar nome de pessoa. Use veículo, placa ou “um veículo de exemplo”.`);
    }
  }
  if (speechIdx.length) {
    const first = steps[speechIdx[0]];
    if (/suporte/i.test(String(first.narration || ""))) {
      issues.push(`STEP ${speechIdx[0] + 1}: suporte só no encerramento, nunca na abertura.`);
    }
    const last = steps[speechIdx[speechIdx.length - 1]];
    if (tutorial.skipClosingPhrase !== true && !String(last.narration || "").includes(CLOSING_PHRASE)) {
      issues.push(`Último step com fala deve terminar com: "${CLOSING_PHRASE}"`);
    }
  }
  if (issues.length) {
    throw new Error(`Roteiro inválido (sync tela/voz):\n- ${issues.join("\n- ")}`);
  }
}

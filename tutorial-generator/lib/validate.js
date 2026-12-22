import fs from "node:fs";
import path from "node:path";
import { isOptionalStep } from "./tutorial.js";
import { waitReady, waitDashboardPainted } from "./actions.js";
import { assertScriptRules } from "./script-rules.js";
import { log } from "./log.js";

const PREP_READY_MS = 25000;

async function prepReady(page) {
  await waitReady(page, { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(250);
}

async function prepGoto(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await prepReady(page);
}

/**
 * Valida seletores ANTES da gravação, seguindo gotos do tutorial.
 * Não fica preso 2min em click falho: navega por URL quando possível.
 */
export async function validateSelectors(page, tutorial) {
  assertScriptRules(tutorial);
  log("TUTORIAL", "validando seletores");
  await prepGoto(page, tutorial.startUrl || "/dashboard");
  const failures = [];
  const skippedOptional = [];

  for (let i = 0; i < tutorial.steps.length; i++) {
    const step = tutorial.steps[i];
    const action = String(step?.action || "").trim();
    const index = i + 1;

    if (action === "goto" && step.url) {
      await prepGoto(page, step.url);
    } else if (
      action === "setViewport" ||
      action === "rememberInput" ||
      action === "gotoFromInput" ||
      action === "gotoRemembered" ||
      action === "waitOverlayGone" ||
      action === "closeDialog" ||
      action === "pin" ||
      action === "phoneFrame" ||
      action === "pdfCapture" ||
      action === "showPdf" ||
      action === "closePdf"
    ) {
      continue;
    } else if (action === "select" && step.selector) {
      const loc = page.locator(step.selector).first();
      if ((await loc.count()) > 0) {
        await loc.selectOption(String(step.value ?? step.text ?? "")).catch(() => {});
        await page.waitForTimeout(200);
      }
    } else if ((action === "type" || action === "fill") && step.selector) {
      const loc = page.locator(step.selector).first();
      if ((await loc.count()) > 0) {
        await loc.fill(String(step.text ?? step.value ?? "")).catch(() => {});
        await page.waitForTimeout(350);
      }
    } else if (action === "click" && step.selector) {
      // Extrai href do seletor (a[href='/veiculos']) e navega direto — evita travar no menu fechado
      const m = String(step.selector).match(/href=['"]([^'"]+)['"]/);
      if (m?.[1]) {
        await prepGoto(page, m[1]);
      } else if (step.url) {
        await prepGoto(page, step.url);
        if (step.waitFor) {
          await page.locator(step.waitFor).first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
        }
      } else if ((step.expectNav || step.holdNav || step.advance) && step.prepClick !== false) {
        const loc = page.locator(step.selector).first();
        if ((await loc.count()) > 0) {
          await loc.click({ timeout: 5000, force: true }).catch(() => {});
          await page.waitForTimeout(500);
          await prepReady(page);
          if (step.waitFor) {
            await page.locator(step.waitFor).first().waitFor({ state: "visible", timeout: 12000 }).catch(() => {});
          }
        }
      }
    }

    if (!step.selector) continue;

    const item = {
      index,
      action: step.action,
      selector: step.selector,
      label: step.label || step.action,
    };

    // Em prep, não exige o próprio botão de clique de navegação (já navegamos pela URL)
    if (action === "click" && (step.expectNav || step.holdNav || step.advance || /href=/i.test(String(step.selector)))) {
      continue;
    }
    if (
      /data-tutorial='gpt-|multas-status-|multas-flash|role=['"]option|rast-trajetos-rodrigo|odometro-dialog|editar-veiculo|veiculo-investidor|veiculo-tab-rastreadores|check-vis-fluxo|check-vis-veiculo|check-vis-validade|check-vis-criar-btn|check-vis-link|check-vis-qr|check-vis-copiar|check-vis-whatsapp|check-pub|check-rel-vincular|check-rel-voltar|check-vis-reabrir|prev-nova|os-nova|os-detalhe|veiculo-opt|veiculo-selector-busca|manut-prev-card-oleo|manut-prev-chip-oleo|manut-prev-oleo-nota|manut-prev-exec-|veiculo-tab-oleo|veiculo-oleo-|view-loc-|manut-prev-busca|manut-prev-manual|manut-preventiva|manut-nova|manut-corr|manut-os-|manut-atalhos-dialog|manut-oficinas|manut-catalogo|manut-tab-|lanc-|cat-|produto-modal|boleto-|adm-|integ-banco|repasse-|lista-rep-|caucao-|saude-tab|gestor-|cmdk-item|cmdk-input|agenda-veiculo|agenda-reservas|loc-cartao-cofre|veiculos-|veiculo-precos|veiculo-reajuste|veiculo-aba-valores|reajuste-nome|det-ctr-editar|det-ctr-valor|det-ctr-odometro|agenda-agendar-vaga|agenda-pronto|agenda-resumo|agenda-quem-|agenda-feito|agenda-mais|agenda-chegou|agenda-encerrar|agenda-falta|agenda-faltou|agenda-calendario|agenda-grade|agenda-locatario|agenda-wizard|agenda-sub-|agenda-dia|agenda-vista-|agenda-card|agenda-salvar|agenda-veiculo-opcao|agenda-veiculo-busca|agenda-aba-dia|oficina_nome|valor_mao_obra|valor_total|repasse_valor|ext_vu_|Placa, locat|Digite para filtrar|data_fim|tutorial-pdf-page|tipo-locacao|guincho-acompanhar|guincheiro-avancar|guincheiro-fila|guincheiro-comprovacao|guincho-fotos|acompanhar-fotos|campo-sair|passageiro-viagem|motorista-rota|motorista-sentido|motorista-pessoa|motorista-chegou|motorista-embarcou|motorista-faltou|motorista-entregou|motorista-abrir-rota|motorista-ida|motorista-volta|transporte-folha|transporte-novo|transporte-pessoas|transporte-trajetos|transporte-escala|transporte-detalhe|it-|transporte-lista|transporte-busca|transporte-home-folha|ativos-home|ativos-lista|ativos-busca|ativo-item|ativo-novo|ativo-ficha|ativos-localizar|ativo-locar|ativos-locacoes|ativos-financeiro|ativos-documentos|ativos-modelo|veiculo-mudar-uso|guincho-chamado|guincho-detalhe|guincho-home|guincho-lista|guincho-busca|guincho-aba-|guincho-resgate|guincho-passar|guincheiro-home|guincheiro-novo|guincheiro-dialogo|transporte-home|transporte-conta|modulos-empresa|modulo-|servicos-|serv-|atend-|fid-chip-|fidelidade-|agenda-lista|view-guincheiro|view-passageiro|acompanhar-publico|acompanhar-comprovantes|linhas-trabalho|role=['"]listbox|role=['"]alertdialog|wizard-decisao-obs|type=['"]month|pagamento-forma|view-inv-fech|manut-prev-|manut-por-placa|corr-nova|man-corr|man-os|man-prev|vinc-veic|gestao-inv-wa|gestao-inv-preview|gestao-inv-config|lista-rep-fechar|lista-rep-liberar|lista-rep-pago|lista-rep-periodo|lista-rep-este-mes|novo-inv-salvar|novo-inv-nome|repasse-pendente|repasse-opt|repasse-revisao|repasse-continuar|repasse-busca|repasse-select|repasse-calcular|repasse-pers|repasse-periodo-pers|view-inv-home|view-inv-nav|view-inv-demo|view-inv-card|view-inv-kpis|view-inv-hero|view-inv-relatorio|det-inv-relatorio|emp-inv|emp-tab|emp-loc|emp-pix|ctr-fin|cobranca-|tut-pix|ger-loc|det-loc|nova-loc|novo-veiculo|view-loc|gestao-loc|det-ctr|rel-picker|rel-tpl-|assinatura-|\.frase|Tudo confirmado|servicos-|serv-|atend-|fid-chip-|fidelidade-|agenda-lista|otp-box|#otp|#acc|#disclose|#go|#lido|#ok|#cv|#skip|locacao-home|menu-locacao|menu-rh_|rh-door|rh-comecar|rh-home|rh-aprov|rh-relat|rh-ponto|rh-fech|rh-config|rh-compliance|guia-rh|func-|meu-rh|comercial-ponto|ponto-dia|aprovar-|filtro-|preview-portal|login-|trocar-senha|mobile-drawer|whats-new|iot-dash|car-home|car-hero|car-tabs|car-fil|car-lista|car-mapa|car-unid|car-tab|car-viol|mapa-car|unid-car|ativo-|ativos-|man-iot|autopecas-|estoque-home|estoque-porta-|produtos-home|produto-editar|config-door-/i.test(
        String(step.selector || "")
      )
    ) {
      continue;
    }

    const loc = page.locator(step.selector).first();
    let count = await loc.count();
    if (count < 1) {
      try {
        await loc.waitFor({ state: "attached", timeout: 8000 });
        count = 1;
      } catch {
        count = 0;
      }
    }

    if (count < 1) {
      if (isOptionalStep(step)) {
        skippedOptional.push(item);
        continue;
      }
      failures.push(item);
      continue;
    }
  }

  const start = tutorial.startUrl || "/dashboard";
  await prepGoto(page, start);
  if (/dashboard/i.test(start)) {
    await waitDashboardPainted(page).catch(() => {});
  }

  if (skippedOptional.length) {
    log(
      "TUTORIAL",
      `seletores opcionais ausentes (ok): ${skippedOptional.map((s) => s.index).join(", ")}`
    );
  }

  if (failures.length) {
    const lines = failures.map(
      (f) =>
        `\nSTEP ${String(f.index).padStart(2, "0")}\naction: ${f.action}\nselector:\n${f.selector}\nnão encontrado.`
    );
    throw new Error(`Tutorial inválido:${lines.join("\n")}`);
  }

  log("TUTORIAL", `seletores OK (obrigatórios)`);
  return { ok: true, optionalMissing: skippedOptional.length };
}

export async function captureError(page, outDir, meta) {
  const errorsDir = path.join(outDir, "errors");
  fs.mkdirSync(errorsDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const shot = path.join(errorsDir, `error-${stamp}.png`);
  try {
    await page.screenshot({ path: shot, fullPage: true });
  } catch {
    /* ignore */
  }
  const info = {
    ...meta,
    url: page.url?.() || meta.url,
    screenshot: shot,
    at: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(errorsDir, `error-${stamp}.json`), JSON.stringify(info, null, 2));
  return info;
}

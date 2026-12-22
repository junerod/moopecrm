import fs from "node:fs";
import path from "node:path";
import { config } from "../config/tutorial.config.js";
import { normalizeTutorial } from "./script-rules.js";

export function loadTutorial(idOrPath) {
  const id = String(idOrPath || "").replace(/\.json$/i, "").trim();
  if (!id) throw new Error("Informe o id do tutorial, ex: 01-primeiros-passos");

  const file = path.isAbsolute(idOrPath)
    ? idOrPath
    : path.join(config.paths.tutorials, `${id}.json`);

  if (!fs.existsSync(file)) {
    throw new Error(`Tutorial não encontrado: ${file}`);
  }

  const raw = fs.readFileSync(file, "utf8");
  const tutorial = JSON.parse(raw);
  if (!tutorial.id || !Array.isArray(tutorial.steps)) {
    throw new Error("Tutorial inválido: precisa de id e steps[]");
  }
  return { tutorial: normalizeTutorial(tutorial), file };
}

export function isOptionalStep(step) {
  return step?.optional === true || step?.ifExists === true;
}

export function collectSelectors(tutorial) {
  const out = [];
  for (let i = 0; i < tutorial.steps.length; i++) {
    const step = tutorial.steps[i];
    if (step.selector) {
      out.push({
        index: i + 1,
        action: step.action,
        selector: step.selector,
        label: step.label || step.action,
        optional: isOptionalStep(step),
      });
    }
  }
  return out;
}

/**
 * Copia capturas já semeadas (ux-audit, Mercado Forte) para o índice do raio-x.
 * Não inventa tela. Só reorganiza evidência existente do mesmo produto.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DESK = path.join(ROOT, "docs/product-xray/screenshots/desktop");
const MOB = path.join(ROOT, "docs/product-xray/screenshots/mobile");

function cp(from: string, to: string) {
  const src = path.join(ROOT, from);
  if (!fs.existsSync(src)) {
    console.log("skip", from);
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(src, to);
  console.log("cp", path.relative(ROOT, to));
}

const desktop: Array<[string, string]> = [
  ["docs/ux-audit/screenshots/01-login/login-desktop-1440.png", "001-login.png"],
  ["docs/ux-audit/screenshots/02-inicio/inicio-desktop-1440.png", "002-inicio.png"],
  ["docs/ux-audit/screenshots/03-inbox/inbox-lista-desktop-1440.png", "003-inbox.png"],
  ["docs/ux-audit/screenshots/03-inbox/inbox-conversa-desktop-1440.png", "004-inbox-conversa.png"],
  ["docs/mercado-forte-bloco-1/screenshots/02-inbox-fila.png", "005-inbox-fila.png"],
  ["docs/ux-audit/screenshots/05-funis/funis-lista-desktop-1440.png", "006-funis.png"],
  ["docs/ux-audit/screenshots/06-kanban/kanban-quadro-desktop-1440.png", "007-kanban.png"],
  ["docs/ux-audit/screenshots/07-contatos/contatos-lista-desktop-1440.png", "008-contatos.png"],
  ["docs/mercado-forte-bloco-3/screenshots/11-contato-360-moope.png", "009-contato-360.png"],
  ["docs/mercado-forte-bloco-2/screenshots/06-agenda-hoje.png", "010-agenda.png"],
  ["docs/mercado-forte-bloco-3/screenshots/01-campanhas-lista.png", "011-campanhas.png"],
  ["docs/mercado-forte-bloco-3/screenshots/05-campanha-resultado.png", "012-campanha-detalhe.png"],
  ["docs/mercado-forte-bloco-2/screenshots/08-home-hoje.png", "002-inicio.png"],
  ["docs/ux-audit/screenshots/09-assistentes/assistentes-lista-desktop-1440.png", "015-assistentes.png"],
  ["docs/ux-audit/screenshots/10-automacoes/automacoes-desktop-1440.png", "016-automacoes.png"],
  ["docs/ux-audit/screenshots/08-conhecimento/conhecimento-desktop-1440.png", "017-conhecimento.png"],
  ["docs/ux-audit/screenshots/02-inicio/hub-ia-desktop-1440.png", "018-ia-hub.png"],
  ["docs/ux-audit/screenshots/12-configuracoes/whatsapp-desktop.png", "019-conexoes.png"],
  ["docs/mercado-forte-bloco-3/screenshots/10-inbox-retrato-moope.png", "020-integracao-inbox-moope.png"],
  ["docs/ux-audit/screenshots/11-meu-negocio/meu-negocio-desktop-1440.png", "021-meu-negocio.png"],
  ["docs/ux-audit/screenshots/12-configuracoes/config-hub-desktop-1440.png", "022-configuracoes.png"],
  ["docs/ux-audit/screenshots/12-configuracoes/equipe-desktop.png", "023-equipe.png"],
  ["docs/ux-audit/screenshots/12-configuracoes/etapas-funil-desktop.png", "024-etapas-funil.png"],
  ["docs/mercado-forte-bloco-1/screenshots/07-quick-replies.png", "025-respostas-rapidas.png"],
  ["docs/ux-audit/screenshots/09-assistentes/modo-ia-desktop.png", "039-distribuicao.png"],
  ["docs/mercado-forte-bloco-3/screenshots/06-desempenho-atendimento.png", "014-desempenho.png"],
  ["docs/mercado-forte-bloco-3/screenshots/03-campanha-template.png", "011b-campanha-template.png"],
  ["docs/mercado-forte-bloco-3/screenshots/04-campanha-preview.png", "011c-campanha-preview.png"],
  ["docs/mercado-forte-bloco-3/screenshots/07-desempenho-comercial.png", "014b-desempenho-comercial.png"],
  ["docs/mercado-forte-bloco-3/screenshots/08-desempenho-atendentes.png", "014c-desempenho-atendentes.png"],
  ["docs/mercado-forte-bloco-3/screenshots/09-funil-gerencial.png", "014d-funil-gerencial.png"],
  ["docs/mercado-forte-bloco-3/screenshots/12-moope-falha-segura.png", "020b-moope-falha-segura.png"],
  ["docs/pre-pilot-checkpoint/screenshots/03-sidebar-final.png", "000-sidebar.png"],
];

const mobile: Array<[string, string]> = [
  ["docs/ux-audit/screenshots/13-mobile/inicio-mobile.png", "002-inicio.png"],
  ["docs/ux-audit/screenshots/13-mobile/inbox-mobile-lista.png", "003-inbox.png"],
  ["docs/ux-audit/screenshots/13-mobile/inbox-mobile-conversa.png", "004-inbox-conversa.png"],
  ["docs/ux-audit/screenshots/13-mobile/funis-mobile.png", "006-funis.png"],
  ["docs/ux-audit/screenshots/13-mobile/kanban-mobile.png", "007-kanban.png"],
  ["docs/ux-audit/screenshots/13-mobile/contatos-mobile.png", "008-contatos.png"],
  ["docs/mercado-forte-bloco-2/screenshots/16-mobile-agenda.png", "010-agenda.png"],
  ["docs/mercado-forte-bloco-3/screenshots/13-mobile-campanhas.png", "011-campanhas.png"],
  ["docs/mercado-forte-bloco-3/screenshots/14-mobile-desempenho.png", "014-desempenho.png"],
  ["docs/ux-audit/screenshots/13-mobile/assistentes-mobile.png", "015-assistentes.png"],
  ["docs/ux-audit/screenshots/13-mobile/automacoes-mobile.png", "016-automacoes.png"],
  ["docs/ux-audit/screenshots/13-mobile/conhecimento-mobile.png", "017-conhecimento.png"],
  ["docs/ux-audit/screenshots/13-mobile/meu-negocio-mobile.png", "021-meu-negocio.png"],
  ["docs/mercado-forte-bloco-3/screenshots/15-mobile-moope-cockpit.png", "020-moope-cockpit.png"],
  ["docs/pre-pilot-checkpoint/screenshots/16-mobile-menu.png", "000-menu.png"],
];

fs.mkdirSync(DESK, { recursive: true });
fs.mkdirSync(MOB, { recursive: true });
for (const [from, name] of desktop) cp(from, path.join(DESK, name));
for (const [from, name] of mobile) cp(from, path.join(MOB, name));
console.log("assemble_ok");

/**
 * Renderizador visual de tabela/cartão de preços em PNG em memória (`@napi-rs/canvas`).
 *
 * Zero browser, zero escrita em disco, ~20–50ms por imagem. Ideal para
 * comparativos com vários planos/produtos/veículos no WhatsApp, usando a marca
 * e a cor de destaque da organização.
 */
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";

import type { PriceCardInput } from "./whatsapp-format";

export interface BrandedPriceCardOptions {
  brandName?: string;
  accentHex?: string;
}

export interface RenderedPriceCard {
  buffer: Buffer;
  mime: "image/png";
  width: number;
  height: number;
}

function normalizarHex(hex: string | undefined): string {
  if (!hex) return "#0F766E";
  const limpo = hex.trim();
  return /^#[0-9a-fA-F]{6}$/.test(limpo) ? limpo : "#0F766E";
}

function quebrarLinha(
  ctx: SKRSContext2D,
  texto: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const palavras = texto.trim().split(/\s+/);
  const linhas: string[] = [];
  let atual = "";

  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width <= maxWidth) {
      atual = teste;
    } else {
      if (atual) linhas.push(atual);
      atual = p;
      if (linhas.length >= maxLines - 1) break;
    }
  }
  if (atual && linhas.length < maxLines) linhas.push(atual);

  if (linhas.length === maxLines) {
    let ultima = linhas[maxLines - 1]!;
    while (ultima.length > 3 && ctx.measureText(`${ultima}…`).width > maxWidth) {
      ultima = ultima.slice(0, -1).trimEnd();
    }
    if (ultima !== linhas[maxLines - 1]) {
      linhas[maxLines - 1] = `${ultima}…`;
    }
  }
  return linhas;
}

function roundRect(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderPriceCardPng(
  input: PriceCardInput,
  opts: BrandedPriceCardOptions = {},
): RenderedPriceCard {
  const width = 1080;
  const padX = 56;
  const innerW = width - padX * 2;
  const accent = normalizarHex(opts.accentHex);
  const brandName = (opts.brandName ?? "").trim();

  const headerH = input.subtitle ? 176 : 142;
  const rowH = 86;
  const tableHeaderH = 48;
  const totalsCount = input.totals?.length ?? 0;
  const totalsH = totalsCount > 0 ? 34 + totalsCount * 50 + 20 : 0;
  const footerH = input.footer ? 76 : 36;
  const totalHeight = Math.max(
    420,
    headerH + 28 + tableHeaderH + input.rows.length * rowH + totalsH + footerH + 36,
  );

  const canvas = createCanvas(width, totalHeight);
  const ctx = canvas.getContext("2d");

  // Fundo limpo
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, width, totalHeight);

  // Cabeçalho escuro elegante com faixa da cor da marca
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = accent;
  ctx.fillRect(0, headerH - 8, width, 8);

  // Marca no topo (quando houver)
  let titleY = 66;
  if (brandName) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(brandName.toUpperCase(), padX, 46);
    titleY = 96;
  }

  // Título principal
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 36px sans-serif";
  const tituloLinhas = quebrarLinha(ctx, input.title, innerW, 1);
  ctx.fillText(tituloLinhas[0] ?? input.title, padX, titleY);

  if (input.subtitle) {
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "400 22px sans-serif";
    const subLinhas = quebrarLinha(ctx, input.subtitle, innerW, 1);
    ctx.fillText(subLinhas[0] ?? input.subtitle, padX, titleY + 38);
  }

  // Cartão branco da tabela
  const cardY = headerH + 28;
  const cardH = tableHeaderH + input.rows.length * rowH + totalsH;
  roundRect(ctx, padX - 12, cardY, innerW + 24, cardH, 20);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cabeçalho das colunas
  ctx.fillStyle = "#64748B";
  ctx.font = "700 18px sans-serif";
  ctx.fillText("ITEM / OPÇÃO", padX + 16, cardY + 32);
  const priceColLabel = "VALOR";
  const labelW = ctx.measureText(priceColLabel).width;
  ctx.fillText(priceColLabel, padX + innerW - 16 - labelW, cardY + 32);

  // Linha divisória do cabeçalho da tabela
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, cardY + tableHeaderH);
  ctx.lineTo(padX + innerW, cardY + tableHeaderH);
  ctx.stroke();

  // Linhas da tabela
  let y = cardY + tableHeaderH;
  input.rows.forEach((row, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(padX - 10, y + 1, innerW + 20, rowH - 2);
    }

    // Valor à direita
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 26px sans-serif";
    const priceW = ctx.measureText(row.price).width;
    const priceX = padX + innerW - 16 - priceW;
    ctx.fillText(row.price, priceX, y + (row.detail ? 40 : 52));

    // Nome do item
    const maxItemW = Math.max(240, priceX - (padX + 16) - 28);
    ctx.fillStyle = "#0F172A";
    ctx.font = "600 24px sans-serif";
    const itemLinha = quebrarLinha(ctx, row.item, maxItemW, 1)[0] ?? row.item;
    ctx.fillText(itemLinha, padX + 16, y + (row.detail ? 38 : 52));

    // Badge de destaque ao lado do item (se couber) ou embaixo
    if (row.detail) {
      ctx.fillStyle = "#64748B";
      ctx.font = "400 18px sans-serif";
      const detLinha = quebrarLinha(ctx, row.detail, maxItemW, 1)[0] ?? row.detail;
      ctx.fillText(detLinha, padX + 16, y + 66);
    }

    if (row.highlight) {
      ctx.font = "600 15px sans-serif";
      const badgeTxt = row.highlight.toUpperCase();
      const badgeW = ctx.measureText(badgeTxt).width + 20;
      const badgeX = padX + innerW - 16 - badgeW;
      const badgeY = y + (row.detail ? 49 : 58);
      if (badgeY + 22 < y + rowH) {
        roundRect(ctx, badgeX, badgeY, badgeW, 24, 12);
        ctx.fillStyle = `${accent}1F`;
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillText(badgeTxt, badgeX + 10, badgeY + 17);
      }
    }

    // Separador inferior
    if (idx < input.rows.length - 1 || totalsCount > 0) {
      ctx.strokeStyle = "#F1F5F9";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y + rowH);
      ctx.lineTo(padX + innerW, y + rowH);
      ctx.stroke();
    }
    y += rowH;
  });

  // Totais / destaques no fim do cartão
  if (input.totals && input.totals.length > 0) {
    ctx.fillStyle = "#F8FAFC";
    roundRect(ctx, padX + 4, y + 14, innerW - 8, totalsCount * 50 + 16, 14);
    ctx.fill();

    let ty = y + 52;
    for (const total of input.totals) {
      ctx.fillStyle = total.bold ? "#0F172A" : "#334155";
      ctx.font = total.bold ? "700 24px sans-serif" : "600 21px sans-serif";
      ctx.fillText(total.label, padX + 24, ty);

      ctx.fillStyle = total.bold ? accent : "#0F172A";
      ctx.font = total.bold ? "800 28px sans-serif" : "700 22px sans-serif";
      const valW = ctx.measureText(total.value).width;
      ctx.fillText(total.value, padX + innerW - 24 - valW, ty);
      ty += 50;
    }
  }

  // Rodapé
  if (input.footer) {
    ctx.fillStyle = "#64748B";
    ctx.font = "400 18px sans-serif";
    const footLinhas = quebrarLinha(ctx, input.footer, innerW, 2);
    let fy = cardY + cardH + 38;
    for (const fl of footLinhas) {
      ctx.fillText(fl, padX, fy);
      fy += 24;
    }
  }

  const buffer = canvas.toBuffer("image/png");
  return {
    buffer,
    mime: "image/png",
    width,
    height: totalHeight,
  };
}

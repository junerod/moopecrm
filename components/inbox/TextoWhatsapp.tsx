"use client";

import { achatarParaLinha, formatarWhatsapp, type Bloco, type Trecho } from "@/lib/messaging/formato-whatsapp";

/**
 * O texto como o WhatsApp mostra: negrito, itálico, tachado, monoespaçado,
 * lista e citação. O que vai para o celular continua com os marcadores —
 * isto só pinta. Sem HTML cru: o corpo da mensagem é texto de cliente.
 */

function Trechos({ filhos }: { filhos: Trecho[] }) {
  return (
    <>
      {filhos.map((f, i) => {
        if (f.tipo === "texto") return <span key={i}>{f.valor}</span>;
        if (f.tipo === "negrito") {
          return (
            <strong key={i} className="font-bold">
              <Trechos filhos={f.filhos} />
            </strong>
          );
        }
        if (f.tipo === "italico") {
          return (
            <em key={i} className="italic">
              <Trechos filhos={f.filhos} />
            </em>
          );
        }
        if (f.tipo === "tachado") {
          return (
            <s key={i} className="line-through">
              <Trechos filhos={f.filhos} />
            </s>
          );
        }
        return (
          <code key={i} className="rounded bg-black/10 px-0.5 font-mono text-[0.92em]">
            <Trechos filhos={f.filhos} />
          </code>
        );
      })}
    </>
  );
}

function BlocoView({ bloco }: { bloco: Bloco }) {
  if (bloco.tipo === "paragrafo") {
    return (
      <div className="whitespace-pre-wrap break-words">
        {bloco.filhos.length === 0 ? <br /> : <Trechos filhos={bloco.filhos} />}
      </div>
    );
  }
  if (bloco.tipo === "citacao") {
    return (
      <div className="my-0.5 whitespace-pre-wrap break-words border-l-2 border-current/40 pl-2">
        {bloco.filhos.length === 0 ? <br /> : <Trechos filhos={bloco.filhos} />}
      </div>
    );
  }
  if (bloco.tipo === "lista") {
    return (
      <div className="break-words">
        {bloco.itens.map((item, i) => (
          <div key={i} className="flex gap-1.5">
            <span className="shrink-0">{item.marca}</span>
            <span className="min-w-0 whitespace-pre-wrap">
              {item.filhos.length === 0 ? <br /> : <Trechos filhos={item.filhos} />}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <code className="my-0.5 block whitespace-pre-wrap break-words rounded bg-black/10 px-1.5 py-0.5 font-mono text-[0.92em]">
      {bloco.valor.length === 0 ? <br /> : bloco.valor}
    </code>
  );
}

export function TextoWhatsapp({ texto, inline = false }: { texto: string; inline?: boolean }) {
  const blocos = formatarWhatsapp(texto);
  if (inline) return <Trechos filhos={achatarParaLinha(blocos)} />;
  return (
    <div className="leading-snug">
      {blocos.map((b, i) => (
        <BlocoView key={i} bloco={b} />
      ))}
    </div>
  );
}

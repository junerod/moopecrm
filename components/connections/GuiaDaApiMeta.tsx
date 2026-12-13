"use client";

/**
 * A comparação fica fechada. Os caminhos são os botões de cima.
 * QR não é a API da Meta. Oficial, parceiro e API de mensagens são.
 */
export function GuiaDaApiMeta() {
  return (
    <details
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
      data-testid="guia-da-api-meta"
    >
      <summary className="cursor-pointer text-sm font-semibold text-[var(--moope-primary)]">
        O que muda entre os caminhos
      </summary>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
        <p>
          O QR lê o celular. Não é essa API, e o WhatsApp pode restringir o número.
          Oficial, parceiro e API de mensagens passam pela Meta.
        </p>
        <p className="font-medium text-[var(--color-text)]">O que não é 100%</p>
        <ul className="list-disc space-y-1 pl-4">
          <li>Depois de 24 horas sem resposta, no caminho da Meta só sai modelo aprovado.</li>
          <li>A Meta cobra a conversa e pode baixar a qualidade do número.</li>
          <li>Grupo completo continua no QR. No oficial, grupo é limitado.</li>
          <li>Este sistema não compra o número nem cria o app na Meta por você.</li>
          <li>
            No celular conectado por QR, a campanha só sai para quem já tem conversa, com pausa
            e horário. Não é disparo frio.
          </li>
        </ul>
      </div>
    </details>
  );
}

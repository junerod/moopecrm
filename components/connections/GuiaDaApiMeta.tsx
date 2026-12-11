"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * O mapa que a pessoa precisa antes de escolher uma aba.
 * QR não é API da Meta. Oficial, parceiro e API de mensagens são.
 * O que não atendemos fica escrito, para a tela não prometer 100%.
 */
export function GuiaDaApiMeta({ onIr }: { onIr: (aba: string) => void }) {
  return (
    <Card className="space-y-4 p-4" data-testid="guia-da-api-meta">
      <div>
        <h2 className="text-sm font-semibold">Como usar a API da Meta</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A API oficial é o número de WhatsApp Business e o Instagram ligados na Meta.
          O QR do celular é outro caminho: não é essa API, e o WhatsApp pode restringir
          o número. No oficial, a Meta cobra a conversa e pode baixar a qualidade.
        </p>
      </div>

      <ol className="grid gap-3 md:grid-cols-3">
        <li className="space-y-2 rounded-lg border border-[var(--color-border)] p-3">
          <p className="text-sm font-medium">1. Você tem o app na Meta</p>
          <p className="text-xs text-muted-foreground">
            ID do número, ID da conta WhatsApp Business e token. Depois cola o webhook
            no painel da Meta. Sem o webhook, envia e não recebe.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => onIr("oficial")}>
            Abrir API Oficial
          </Button>
        </li>
        <li className="space-y-2 rounded-lg border border-[var(--color-border)] p-3">
          <p className="text-sm font-medium">2. O número foi comprado num parceiro</p>
          <p className="text-xs text-muted-foreground">
            O parceiro já é quem fala com a Meta. Você cola a chave que ele entregou
            e devolve o webhook para ele. É WhatsApp oficial, com a mesma janela de 24 horas.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => onIr("parceiro")}>
            Abrir provedor parceiro
          </Button>
        </li>
        <li className="space-y-2 rounded-lg border border-[var(--color-border)] p-3">
          <p className="text-sm font-medium">3. Instagram</p>
          <p className="text-xs text-muted-foreground">
            O Direct entra pela API oficial, com o @ da empresa. Post, comentário e
            publicação pedem uma autorização a mais. Anúncio e a conta do concorrente
            não são lidos.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => onIr("direct")}>
            Abrir Instagram
          </Button>
        </li>
      </ol>
      <p className="text-xs text-muted-foreground">
        A aba de API de mensagens é outro número oficial, com a mesma janela de 24 horas.
        O modelo aprovado fica na locadora, não nesta tela.
      </p>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            O que a API oficial atende
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
            <li>Receber e responder enquanto a janela de 24 horas está aberta.</li>
            <li>Fora dela, só modelo aprovado pela Meta.</li>
            <li>Campanha em massa com modelo aprovado, no número da API Oficial e no número do parceiro.</li>
            <li>Direct do Instagram na mesma caixa.</li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            O que não é 100%
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
            <li>Grupo completo continua no QR. No oficial, grupo é limitado.</li>
            <li>Texto livre não sai depois de 24 horas sem resposta do cliente.</li>
            <li>A Meta cobra a conversa e pode baixar a qualidade do número.</li>
            <li>Este sistema não compra o número nem cria o app na Meta por você.</li>
            <li>
              No celular conectado por QR, a campanha só sai para quem já tem conversa, com pausa
              e horário. Não é disparo frio.
            </li>
          </ul>
        </div>
      </div>
    </Card>
  );
}

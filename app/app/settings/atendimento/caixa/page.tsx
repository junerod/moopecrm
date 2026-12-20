import { RecomecarFila } from "@/components/inbox/RecomecarFila";
import { Card } from "@/components/ui/card";

import { CascaDoAtendimento } from "../_casca";
import { carregarAtendimento } from "../_guarda";

export const dynamic = "force-dynamic";

export default async function CaixaDoAtendimentoPage() {
  await carregarAtendimento({ admin: true });

  return (
    <CascaDoAtendimento
      ajuda="atendimento-caixa"
      titulo="Recomeçar a caixa"
      descricao="Duas saídas, as duas pedem confirmação de novo. Só o administrador chega aqui."
      faz="Zerar fecha o que ainda está em trabalho e guarda o histórico em Fechadas. Limpar apaga as conversas."
      naoFaz="Não muda quem recebe a próxima conversa. Não desliga a IA. Não mexe no funil."
    >
      <Card className="max-w-2xl space-y-4 border-error/40 p-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Fila do WhatsApp</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Zerar a fila guarda o histórico em Fechadas. Limpar a caixa apaga as conversas. As
            duas pedem confirmação de novo. O mesmo painel abre pela engrenagem da Caixa de
            entrada.
          </p>
        </div>
        <RecomecarFila />
      </Card>
    </CascaDoAtendimento>
  );
}

/**
 * Configurações → Distribuição de atendimento (issue #144).
 *
 * Hub com portas. Cada assunto mora numa tela própria, para a pessoa não
 * misturar fila, IA e próximo passo no mesmo formulário.
 *
 * Gate = manager+. A caixa (zerar/limpar) continua só do administrador.
 */
import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";

import { carregarAtendimento, resumoDoHub } from "./_guarda";
import { HubDoAtendimento } from "./_hub";

export const dynamic = "force-dynamic";

export default async function AtendimentoSettingsPage() {
  const estado = await carregarAtendimento();

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="distribuicao" />}
        titulo="Distribuição de atendimento"
        descricao="Escolha a porta do assunto. Cada tela explica o que muda e o que fica como está."
      />
      <HubDoAtendimento resumo={resumoDoHub(estado)} isAdmin={estado.isAdmin} />
    </div>
  );
}

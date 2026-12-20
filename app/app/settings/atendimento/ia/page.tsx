import { AiModeForm } from "../_ai-mode";
import { CascaDoAtendimento } from "../_casca";
import { carregarAtendimento } from "../_guarda";

export const dynamic = "force-dynamic";

export default async function IaDoAtendimentoPage() {
  const estado = await carregarAtendimento();

  return (
    <CascaDoAtendimento
      ajuda="atendimento-ia"
      titulo="Como a IA atende"
      descricao="Escolha o quanto a inteligência pode fazer na conversa. Quem manda na conversa continua sendo o comando da caixa de entrada."
      faz="Define se a IA fica quieta, se só sugere, se pede confirmação, ou se responde sozinha dentro do que foi autorizado."
      naoFaz="Não troca o dono da conversa. Não liga o ciclo do próximo passo. Não publica o assistente."
    >
      <AiModeForm initial={{ configured: estado.ai_mode }} />
    </CascaDoAtendimento>
  );
}

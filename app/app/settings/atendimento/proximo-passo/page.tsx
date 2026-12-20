import { CicloSdrForm } from "../_ciclo-sdr";
import { CascaDoAtendimento } from "../_casca";
import { carregarAtendimento } from "../_guarda";

export const dynamic = "force-dynamic";

export default async function ProximoPassoPage() {
  const estado = await carregarAtendimento();

  return (
    <CascaDoAtendimento
      ajuda="atendimento-sdr"
      titulo="Próximo passo no card"
      descricao="O assistente combina o que fazer depois. Esta tela diz se esse combinado entra no card sozinho."
      faz="Ligado, o passo combinado entra no card quando o card ainda está sem próximo passo. Desligado, uma pessoa aprova antes, como hoje."
      naoFaz="Não troca passo que uma pessoa já escreveu. Não marca ganho ou perda. Não muda o modo da IA."
    >
      <CicloSdrForm initial={{ ligado: estado.ciclo_sdr_ligado }} />
    </CascaDoAtendimento>
  );
}

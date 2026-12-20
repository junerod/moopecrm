import { AtendimentoForm } from "../_form";
import { CascaDoAtendimento } from "../_casca";
import { carregarAtendimento } from "../_guarda";

export const dynamic = "force-dynamic";

export default async function QuemRecebePage() {
  const estado = await carregarAtendimento();

  return (
    <CascaDoAtendimento
      ajuda="atendimento-fila"
      titulo="Quem recebe a conversa"
      descricao="Aqui você decide quem pega o cliente novo, e o que cada atendente consegue ver."
      faz="Define se a conversa nova espera alguém clicar, ou se o sistema entrega para quem está disponível. Também limita o que o atendente enxerga."
      naoFaz="Não muda conversa que já tem dono. Não liga a IA. Não apaga histórico."
    >
      <AtendimentoForm
        initial={{
          mode: estado.mode,
          max_retries: estado.max_retries,
          backoff_seconds: estado.backoff_seconds,
          visibility_mode: estado.visibility_mode,
          fila_desde: estado.fila_desde,
        }}
      />
    </CascaDoAtendimento>
  );
}

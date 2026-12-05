/**
 * O que um leigo precisa saber para ler a tela e decidir o modelo.
 *
 * Não há um botão de "resposta mais simples" separado do modelo publicado.
 * Inventar esse botão seria ensinar uma coisa que o produto não faz.
 */
export function ManualDoGasto() {
  return (
    <section className="rounded-lg border bg-card p-4" data-testid="manual-do-gasto">
      <h2 className="text-sm font-medium">Como ler esta conta</h2>
      <div className="mt-3 grid gap-4 text-sm text-muted-foreground md:grid-cols-2">
        <p>
          A contagem não começa hoje. Cada chamada que passou pelo CRM já está
          gravada, de qualquer provedor e de qualquer modelo conectado. Sem
          datas, a tela mostra os últimos 30 dias. O máximo de uma busca é 90.
        </p>
        <p>
          O número é o que o CRM mediu, não a fatura do provedor. Cache, áudio,
          imagem e a indexação de documento podem ficar de fora. Uma linha sem
          preço conhecido entra na contagem de vezes e fica marcada: o total em
          dólar, nesse caso, é menor do que a fatura.
        </p>
        <p>
          A frase que o cliente lê usa o modelo publicado no assistente. Trocar
          esse modelo muda a qualidade e o preço de toda resposta. Não existe
          um controle à parte para pedir uma resposta mais básica ou mais
          elaborada: isso é o modelo do assistente.
        </p>
        <p>
          O trabalho interno — resumo, etapa, proteção, funil e follow-up —
          já usa o modelo menor, salvo quando alguém escolheu outro no painel.
          Se a linha Responder o cliente for quase todo o custo, a economia
          está no modelo do assistente. Se as outras linhas pesarem, alguém
          fixou um modelo caro nelas.
        </p>
      </div>
    </section>
  );
}

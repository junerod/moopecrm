# PREFLIGHT — ler ANTES de gerar qualquer vídeo

Sem isto o vídeo sai com tela branca, tela preta ou “MOOPE” falado errado.

## Pronúncia (TTS)

- Escrito: **MOOPE**. Falado: **MUPE**.
- Os dois O têm som de U. Nunca môpe, múpi, mópi nem soletre.
- O gerador manda `Mupe` ao TTS. Não desligar isso.
- Escrito: **Asaas**. Falado: **Asas** (asa de passarinho, plural).

## Tela branca (troca de rota)

- `goto` / clique que muda de página: **sem narração**.
- Sempre `selector` ou `waitFor` do destino já pintado.
- Preferir o clique do operador (`data-tutorial` + `holdNav`) em vez de `page.goto`.
- Fala só depois que o destino pintou.
- Um `generate.js` por vez.

## Tela preta (popup)

- Abrir diálogo: **sem `holdNav`**. Hold fotografa o overlay e vira preto.
- Fechar com `closeDialog` + `waitFor` da tela de baixo.
- Só então `goto` / próxima fala.
- Nunca Escape solto + navegar em cima do overlay.

## Portal do investidor

- Desktop, largura normal. **Sem `phoneFrame`**.
- Ao abrir: `scrollTo(0,0)`. Nunca `scrollIntoView` nos KPIs (flex `order` manda para veículos).
- Fala de indicadores com a viewport no **topo**. `noScroll` depois do topo.
- Nunca `pin start` no card escuro de extratos (vira tela preta). Centralizar o cartão do mês.
- Abrir demonstrativo: esperar `view-inv-demo-ready` (números), não o chrome vazio.
- Falar: acesso no **computador ou no celular**, mesma tela.

## `phoneFrame`

- Só em tela pública de celular (ex.: vistoria no link).
- Nunca no preview do investidor.
- App do locatário: `"format": "phone"` e `"auth": "guest"`. A gravação usa a tela estreita do celular (barra de baixo). Sem `phoneFrame` em cima do portal.

## App do locatário

- Login com o CPF. A senha inicial é o mesmo CPF, só números.
- Fale “toque”, não “clique”. Uma ideia por tela.
- Não abra WhatsApp, PIX, CRLV nem a câmera do QR. Mostre o botão e explique.
- SOS: mostrar o telefone 0800. Não dispare a ligação.
- Encerramento deste vídeo: “entre em contato com a sua locadora.” O locatário não fala com o suporte MOOPE.

## Encerramento

`Se ainda tiver alguma dúvida, entre em contato com o suporte MOOPE.`

## Voz (a que já usamos)

Não trocar de voz nem de modelo.

- Provedor OpenAI, modelo `gpt-4o-mini-tts`, voz `coral`, `speed` 1.
- A chave já está no `.env` do gerador ou do backend. Não imprimir a chave. Crédito acabado (HTTP 429) para o generate e avisa. Não deixar o processo pendurado.
- Cache em `tutorial-generator/cache/tts`, por hash do texto. `--force-tts` só se o texto da fala mudou.
- Em cada JSON, `ttsInstructions` com este texto:

`Fale em português do Brasil como uma pessoa de verdade, sentada ao lado de quem está usando o computador pela primeira vez. Voz feminina natural, quente e calma, sem tom de robô, sem locução de propaganda e sem pressa. Frases curtas. Uma ideia de cada vez. Desça a entonação no fim de cada frase. A marca escrita MOOPE se fala sempre MUPE: os dois O soam como U. Asaas se fala Asas.`

- Última fala: a frase de suporte e `"closing": true`. O gerador desce o tom sozinho.

## Sync de voz e imagem

A fala descreve o que já está na tela.

- Troca de rota sem narração. A frase entra no step seguinte, com o destino pintado (`selector` ou `waitFor`).
- Step sem fala corre no fim da narração anterior, nunca junto com a voz da tela nova.
- Clique lento (salvar, fechar, PDF) termina dentro do `prePauseMs` do step falado. Se a voz começa antes da tela, aumenta o `prePauseMs`.
- `holdNav` só em navegação de página. Diálogo com `holdNav` vira tela preta.
- Botão que nasce desabilitado: seletor `:not([disabled])` e `jsClick: true`. `force: true` não dispara o clique do React.
- Data e mês: `fillDirect`. Lista: `scrollIntoViewIfNeeded`, sem passar o mouse na seta do menu.
- Seletor que só existe depois de um clique entra na lista de skip da validação. Sem isso o generate aborta antes do TTS.
- Highlight não força `position: relative` em elemento `fixed`, `absolute` ou `sticky`.
- Um `node scripts/generate.js` por vez.

## PDF, aba e documento

- Não abrir WhatsApp, PIX, câmera, CRLV nem aba nova.
- PDF do próprio MOOPE, quando o roteiro pede para mostrar: mesma aba, overlay do gerador (`pdfCapture`, `showPdf`, `closePdf`). Iframe e `window.open` saem em branco.
- Cobrir CPF, CNPJ e o nome espaçado na mesma linha do documento antes de gravar. Não falar nem imprimir documento, token ou URL do arquivo.

## Dados, ambiente e entrega

- Grava em `http://localhost:3666`. Não usar URL de produção. O gerador recusa host que não seja localhost.
- Banco só local, com host `localhost` ou `127.0.0.1` confirmado antes de escrever. Sem deploy. Sem commit, salvo pedido explícito. Não reverter arquivo sujo de outra tarefa.
- Não rodar de novo um seed que cria lançamento novo. Limpeza só se o usuário pedir, e nunca com flag que apague o exemplo inteiro sem esse pedido.
- O CRM sobe com `pnpm dev` na raiz (porta 3666). Mudança de tela só vale com o dev server no ar.
- Antes do generate completo: `node scripts/quick-run.js <id> "<primeiro label>" "<último label>"`.
- Generate: `npm run tutorial:generate -- <id>` dentro de `tutorial-generator`.
- Entregar só se `qa.json` passar: 1920×1080, áudio e vídeo dentro da tolerância, nenhuma faixa branca ou preta. Olhar os frames das telas que o roteiro prometeu.
- Saída: `tutorial-generator/output/<id>/final.mp4`.
- Se o processo imprimir `[ERROR]` e não sair, encerrar o PID. O browser segura o processo.

## Tom (todos os vídeos)

O espectador **não sabe nada**. Fale como quem ensina o primeiro dia.

- Prático e objetivo. Sem frase de efeito, sem enrolação, sem “a plataforma que transforma”.
- Explique o que a tela faz e o que clicar. Uma ideia por step.
- Sem segundos de tela parada sem áudio (exceto navegação silenciosa).
- Sem tela branca. Sem tela preta.
- Mostrar o fluxo de verdade: preencher, **salvar**, depois um caso que já tem dados.
- WhatsApp: o sistema pode mandar sozinho (boleto novo / atraso). Também dá para falar pelo **CRM MOOPE** com o número da locadora. Detalhe do CRM: tutorial do CRM ou suporte.
- Não abrir PDF, WhatsApp externo nem aba nova.
- Escrito MOOPE. Falado **MUPE**.

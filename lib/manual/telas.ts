import type { Bloco, Capitulo } from "@/lib/manual/conteudo";

/**
 * Um capítulo por tela. O livro ao lado do título abre ESTE id,
 * nunca o capítulo de outra tela.
 *
 * O texto longo que já existia (caixa, funil, locadora, escritório)
 * continua em `conteudo.ts`. Aqui está o que a pessoa vê na tela.
 */

function cap(
  id: string,
  titulo: string,
  resumo: string,
  palavras: readonly string[],
  blocos: readonly Bloco[],
): Capitulo {
  return { id, numero: 0, titulo, resumo, palavras, blocos };
}

function atalho(titulo: string, href: string, cta: string): Bloco {
  return { tipo: "atalho", titulo, href, cta };
}

export const TELAS_EXTRAS: readonly Capitulo[] = [
  cap(
    "instagram",
    "Como usar a tela do Instagram",
    "Posts da conta, um texto para publicar depois, e os anúncios que a Meta já mostra.",
    ["instagram", "post", "publicar", "anúncio", "meta business", "direct", "comentário", "legenda"],
    [
      {
        tipo: "p",
        texto: "Esta tela não liga o WhatsApp e não pede o código do celular. São três abas: Posts, Publicar e Anúncios.",
      },
      {
        tipo: "cards",
        itens: [
          {
            titulo: "Posts",
            texto: "Os posts da conta, do mais novo para o mais antigo. Se nenhuma conta estiver ligada, o botão leva a Conexões, na aba Instagram.",
          },
          {
            titulo: "Publicar",
            texto: "Você cola o que a empresa já diz e guarda o texto. Guardar não publica no Instagram. Publicar é outro passo, e só sai com o seu ok.",
          },
          {
            titulo: "Anúncios",
            texto: "Lê campanha, gasto, alcance, impressão e clique que a Meta devolve. Daqui não se cria anúncio e não se gasta dinheiro.",
          },
        ],
      },
      {
        tipo: "passos",
        itens: [
          "Abra Instagram no menu.",
          "Em Posts, veja se a conta está ligada. Se pedir autorização de novo, é a sessão da Meta que venceu — o WhatsApp que já atende não muda.",
          "Em Publicar, cole o material e toque em Guardar rascunho. O texto fica aqui. O Instagram ainda não recebeu.",
          "Se colar um texto que viu num concorrente, a leitura usa só o que você colou. Ela não inventa alcance, salvamento nem verba.",
          "Em Anúncios, Conectar Meta Business só se você quiser ver os números. Sem essa ligação, o Direct e os posts continuam.",
        ],
      },
      {
        tipo: "aviso",
        texto: "Não existe disparo de Direct para uma lista. Mensagem de campanha é no WhatsApp, na tela Campanhas. O Direct de quem escreve para a empresa cai na caixa de entrada.",
      },
      atalho("Abrir a tela do Instagram", "/app/instagram", "Instagram"),
      atalho("Ligar o @ da empresa", "/app/connections?aba=instagram", "Conexões, aba Instagram"),
    ],
  ),
  cap(
    "conexoes",
    "Como escolher o caminho em Conexões",
    "Cinco caminhos em botões. A lista do caminho escolhido fica embaixo.",
    ["conexão", "conexões", "qr", "código", "oficial", "parceiro", "instagram", "aba"],
    [
      {
        tipo: "p",
        texto: "Toque no caminho. A lista abre em seguida. Não misture o celular com o número oficial. A comparação fica fechada até você abrir O que muda entre os caminhos, na própria página.",
      },
      {
        tipo: "tabela",
        cabecalho: ["Aba", "Para que serve"],
        linhas: [
          ["Números por QR", "Lê o código no celular. Não é a API da Meta. O WhatsApp pode restringir o número."],
          ["API Oficial (Meta)", "Número de WhatsApp Business na Meta. A Meta cobra, pode baixar a qualidade e, depois de 24 horas sem resposta, só aceita modelo aprovado."],
          ["Provedor parceiro", "O número foi comprado num parceiro. Continua sendo WhatsApp oficial, com a mesma janela de 24 horas."],
          ["API de mensagens", "Outro número oficial, com a mesma janela de 24 horas."],
          ["Instagram", "Liga o @ da empresa. O Direct cai na caixa. Posts e anúncios ficam na tela Instagram."],
        ],
      },
      {
        tipo: "passos",
        itens: [
          "Toque em Números por QR, API Oficial, Provedor parceiro, API de mensagens ou Instagram. A lista desse caminho aparece logo abaixo.",
          "Para o celular: Números por QR, Conectar novo WhatsApp, e aponte a câmera em Aparelhos conectados.",
          "Para o Instagram: aba Instagram, informe o @ e Continuar com Instagram. Senha e Authenticator ficam na Meta.",
          "Ligado recebe. Se a tela pedir um passo, faça esse passo. Desligado não recebe mensagem nova.",
        ],
      },
      {
        tipo: "aviso",
        texto: "O guia do QR, passo a passo, está no capítulo Como conectar o WhatsApp. A tela de posts está no capítulo Como usar a tela do Instagram.",
      },
      atalho("Abrir Conexões", "/app/connections", "Conexões"),
    ],
  ),
  cap(
    "inicio",
    "O que a tela Início mostra",
    "O pulso do período: cartões coloridos e o que pede atenção.",
    ["início", "home", "hoje", "período", "leads", "conversão"],
    [
      {
        tipo: "p",
        texto: "É a primeira tela depois de entrar. Os cartões coloridos resumem o período. A letra fica branca em cima da cor.",
      },
      {
        tipo: "passos",
        itens: [
          "Troque o período: hoje, 7 dias, este mês, mês passado ou 30 dias. Ou escolha as datas e toque em Ver período.",
          "Funil mostra em que etapa os negócios estão.",
          "Os blocos de baixo são o que pede a sua atenção: prioridades, equipe e campanha.",
        ],
      },
      atalho("Abrir o Início", "/app/inicio", "Início"),
    ],
  ),
  cap(
    "agenda",
    "Como usar a agenda",
    "O que está marcado, com quem, e quem atende.",
    ["agenda", "horário", "compromisso", "remarcar", "cancelar", "google"],
    [
      {
        tipo: "p",
        texto: "O calendário mostra o mês, a semana e o dia. A lista diz quando, com quem, o que foi marcado e o estado.",
      },
      {
        tipo: "passos",
        itens: [
          "Hoje volta para a data de agora.",
          "Novo agendamento pede um tipo já cadastrado. Os tipos ficam em Configurações, Tipos de agendamento.",
          "Remarcar e cancelar ficam na linha do compromisso.",
          "Se o Google Agenda aparecer, só conecta quando quem instalou o sistema já cadastrou as chaves. Sem isso, a agenda daqui continua.",
        ],
      },
      atalho("Abrir a agenda", "/app/agenda", "Agenda"),
    ],
  ),
  cap(
    "radar",
    "O que o radar mostra",
    "Quem esfriou e o que fazer com essa pessoa.",
    ["radar", "esfriou", "crítico", "em risco", "parado"],
    [
      {
        tipo: "p",
        texto: "É a lista de quem parou. Não é a caixa de entrada e não é o quadro.",
      },
      {
        tipo: "passos",
        itens: [
          "Crítico pede ação agora. Em risco ainda dá tempo. Em voo já tem um retorno marcado.",
          "Assumir traz a conversa para você.",
          "Toque na linha para abrir a conversa ou o quadro.",
        ],
      },
      atalho("Abrir o radar", "/app/radar", "Radar"),
    ],
  ),
  cap(
    "respostas",
    "Como usar uma resposta rápida",
    "Texto salvo para colar na conversa. Não é o modelo aprovado da Meta.",
    ["resposta rápida", "atalho", "barra", "texto salvo", "compartilhado"],
    [
      {
        tipo: "p",
        texto: "Resposta rápida é um texto seu, para não reescrever a mesma frase. O modelo aprovado da Meta é outra coisa: ele fica em Conexões, no número oficial.",
      },
      {
        tipo: "passos",
        itens: [
          "Nova resposta pede um nome curto e o texto.",
          "Pessoal só você vê. Compartilhado a equipe usa. Quem compartilha é gerente ou administrador.",
          "Na conversa, a barra / abre a lista. Escolher cola o texto no campo. Você ainda pode editar antes de enviar.",
        ],
      },
      atalho("Abrir respostas rápidas", "/app/templates", "Respostas rápidas"),
    ],
  ),
  cap(
    "funil",
    "Como usar o quadro",
    "As colunas são as etapas. O cartão é a pessoa.",
    ["funil", "quadro", "coluna", "cartão", "arrastar", "estrela"],
    [
      {
        tipo: "p",
        texto: "Cada funil é um quadro. A estrela marca o quadro padrão. Arrastar o cartão muda a etapa.",
      },
      {
        tipo: "passos",
        itens: [
          "Abra Funis e escolha o quadro.",
          "Arraste o cartão para a coluna certa, ou use a seta da etapa.",
          "Toque no cartão para ver a pessoa, a conversa e o histórico.",
          "Para mudar o nome das colunas, use Etapas do funil. Isso é outra tela.",
        ],
      },
      atalho("Abrir os funis", "/app/kanban", "Funis"),
    ],
  ),
  cap(
    "contatos",
    "Como usar a lista de contatos",
    "As pessoas que já falaram com a empresa.",
    ["contato", "pessoa", "lista", "ficha", "telefone"],
    [
      {
        tipo: "p",
        texto: "A lista é de pessoas, não de conversas. A conversa abre pela caixa. A ficha abre ao tocar na pessoa.",
      },
      {
        tipo: "passos",
        itens: [
          "Procure pelo nome.",
          "Abra a ficha para ver o que já sabemos dessa pessoa.",
          "Importar o histórico antigo grava o texto. Não faz o assistente responder esse passado.",
        ],
      },
      atalho("Abrir contatos", "/app/contacts", "Contatos"),
    ],
  ),
  cap(
    "etapas",
    "Como mudar as etapas do funil",
    "O nome de cada coluna do quadro.",
    ["etapa", "coluna", "nome do funil", "pipeline"],
    [
      {
        tipo: "p",
        texto: "Aqui se muda o nome e a ordem das colunas. O cartão que já está numa coluna continua nela.",
      },
      {
        tipo: "passos",
        itens: [
          "Escolha o funil.",
          "Renomeie a coluna com a palavra que a equipe fala no dia a dia.",
          "Salve. O quadro passa a mostrar o nome novo.",
        ],
      },
      atalho("Abrir as etapas", "/app/settings/tenant/pipelines", "Etapas do funil"),
    ],
  ),
  cap(
    "campanha-nova",
    "Os seis passos da campanha no WhatsApp",
    "Motivo, público, texto, por onde, quando, e a revisão antes de enviar.",
    ["criar campanha", "wizard", "motivo", "público", "modelo aprovado", "guardar para depois"],
    [
      {
        tipo: "p",
        texto: "São seis passos, nesta ordem: O motivo, Para quem, A mensagem, Por onde, Quando, Conferir. O texto que a pessoa vai ler aparece antes de enviar.",
      },
      {
        tipo: "passos",
        itens: [
          "O motivo só sugere o texto. Você ainda edita.",
          "Para quem: marque a lista. O número de pessoas aparece antes de seguir.",
          "A mensagem: escreva o texto. O nome da pessoa entra sozinho se você usar o campo de nome.",
          "Por onde: WhatsApp, e-mail, ou os dois. Escolha o número.",
          "No celular conectado, só recebe quem já conversou nesse WhatsApp. No número com modelo aprovado, quem nunca falou pode receber, e a pessoa recebe o modelo, não o texto que você escreveu no passo anterior.",
          "Quando: agora ou num horário. Conferir mostra a revisão. Enviar coloca na fila.",
          "Guardar para depois deixa a campanha na lista, em Ainda não saiu. Nada é enviado.",
        ],
      },
      {
        tipo: "aviso",
        texto: "Instagram não entra nesta fila. Post é na tela Instagram. A fila para de madrugada e quando o teto do dia enche. Quem ficou esperando não vira falha.",
      },
      atalho("Criar campanha no WhatsApp", "/app/campanhas/nova", "Campanha no WhatsApp"),
    ],
  ),
  cap(
    "campanha-resultado",
    "Como ler o resultado da campanha",
    "Quantos saíram, quem respondeu e quem ficou de fora. Anúncio da Meta é outra tela.",
    ["resultado", "enviada", "respondeu", "ficou de fora", "métrica"],
    [
      {
        tipo: "p",
        texto: "Esta tela é o resultado de UMA campanha de WhatsApp ou de e-mail. Os números de anúncio do Meta Business ficam em Instagram, aba Anúncios. Não misture os dois.",
      },
      {
        tipo: "tabela",
        cabecalho: ["O que aparece", "O que significa"],
        linhas: [
          ["Enviada", "Saiu no WhatsApp ou no e-mail."],
          ["Respondeu", "A pessoa respondeu depois do envio."],
          ["Ficou de fora", "Não foi. O motivo fica na linha: bloqueada, pediu para parar, sem WhatsApp, sem e-mail."],
          ["Não saiu", "Tentou e o envio não aconteceu, ou a campanha foi cancelada."],
        ],
      },
      {
        tipo: "aviso",
        texto: "Se o canal não devolve um número, a tela não inventa. Cancelar para o que ainda não saiu. O que já saiu não volta.",
      },
      atalho("Voltar para a lista", "/app/campanhas", "Campanhas"),
    ],
  ),
  cap(
    "hub-ia",
    "Por onde começar na inteligência",
    "A lista do que a inteligência faz. Cada linha abre uma tela.",
    ["inteligência", "hub", "assistente", "bot", "menu"],
    [
      {
        tipo: "p",
        texto: "Esta página só lista. O estado de ligado, pausado ou com erro fica na lista de assistentes e de bots, não aqui.",
      },
      {
        tipo: "passos",
        itens: [
          "Assistentes é quem responde a conversa.",
          "Bots é o menu de 1, 2, 3 no WhatsApp.",
          "Conhecimento é o que ele pode consultar.",
          "Execuções mostra o que aconteceu agora.",
        ],
      },
      atalho("Abrir a lista", "/app/ai", "Inteligência"),
    ],
  ),
  cap(
    "roteadores",
    "Como funciona um roteador",
    "Entrega a conversa para o assistente certo, num número.",
    ["roteador", "entrega", "reserva", "número"],
    [
      {
        tipo: "p",
        texto: "O roteador lê o que a pessoa quer e entrega a conversa para o assistente certo.",
      },
      {
        tipo: "passos",
        itens: [
          "Ligado está no número. Pausado não entrega conversa.",
          "Cada roteador aponta para um canal.",
          "O assistente de reserva atende quando nenhum outro serve.",
        ],
      },
      atalho("Abrir roteadores", "/app/ai/routers", "Roteadores"),
    ],
  ),
  cap(
    "chaves",
    "Como colocar a chave da inteligência",
    "A chave da sua conta. Ela fica guardada e não aparece de novo.",
    ["chave", "anthropic", "openai", "google", "colar"],
    [
      {
        tipo: "p",
        texto: "A conta de inteligência é sua. Você cola a chave aqui. Sem chave, o assistente não responde.",
      },
      {
        tipo: "passos",
        itens: [
          "Pegue a chave no site da Anthropic, da OpenAI ou do Google.",
          "Cole aqui e salve. O nome fica. O segredo não volta para a tela.",
          "Trocar a chave de um assistente que já responde exige publicar o assistente de novo. Só salvar não troca o que está no ar.",
        ],
      },
      atalho("Abrir as chaves", "/app/ai/credentials", "Chaves"),
    ],
  ),
  cap(
    "provedores",
    "O que é um provedor",
    "De onde vem a inteligência: Anthropic, OpenAI ou Google.",
    ["provedor", "anthropic", "openai", "google", "ligado"],
    [
      {
        tipo: "p",
        texto: "Provedor é a empresa da inteligência. Aqui você vê qual está em uso.",
      },
      {
        tipo: "passos",
        itens: [
          "Ligado é o que responde agora.",
          "Pausado está cadastrado e não é o da vez.",
          "Erro significa que a última chamada falhou. Olhe a chave.",
        ],
      },
      atalho("Abrir provedores", "/app/ai/providers", "Provedores"),
    ],
  ),
  cap(
    "memoria",
    "O que a memória guarda",
    "Regras que todos os assistentes desta empresa seguem.",
    ["memória", "regra", "todos os assistentes"],
    [
      {
        tipo: "p",
        texto: "É uma regra curta, do jeito que você falaria com um colega novo. Vale em qualquer conversa.",
      },
      {
        tipo: "passos",
        itens: [
          "Escreva a regra.",
          "Salvar passa a valer nas próximas respostas.",
          "Apagar tira a regra. O que já foi dito continua no histórico.",
        ],
      },
      atalho("Abrir a memória", "/app/ai/memory", "Memória"),
    ],
  ),
  cap(
    "skills",
    "O que é uma habilidade",
    "Algo que o assistente só usa quando a conversa pede.",
    ["skill", "habilidade", "instalar", "remover"],
    [
      {
        tipo: "p",
        texto: "Habilidade instalada está disponível. Fora da lista, o assistente não usa.",
      },
      {
        tipo: "passos",
        itens: [
          "Instale uma pronta ou envie a sua.",
          "Ele carrega na hora. Você não escolhe no meio da conversa.",
          "Remover tira a habilidade das próximas respostas.",
        ],
      },
      atalho("Abrir habilidades", "/app/ai/skills", "Habilidades"),
    ],
  ),
  cap(
    "casos",
    "Quando nasce um caso",
    "A inteligência travou em algo que só uma pessoa resolve.",
    ["caso", "aberto", "respondido", "trava"],
    [
      {
        tipo: "p",
        texto: "A conversa com o cliente continua. O caso é o pedido de ajuda para a equipe.",
      },
      {
        tipo: "passos",
        itens: [
          "Aberto pede a sua resposta.",
          "Respondido volta para a inteligência continuar.",
          "Abra o caso, escreva o que falta e envie.",
        ],
      },
      atalho("Abrir casos", "/app/ai/cases", "Casos"),
    ],
  ),
  cap(
    "alertas",
    "O que chega nos alertas",
    "Onde a inteligência pediu uma pessoa. Não é a caixa de mensagens.",
    ["alerta", "aberto", "resolvido", "pessoa"],
    [
      {
        tipo: "passos",
        itens: [
          "Aberto ainda espera alguém.",
          "Resolvido já teve resposta.",
          "Abra o alerta, leia o que travou e responda.",
        ],
      },
      atalho("Abrir alertas", "/app/ai/inbox", "Alertas"),
    ],
  ),
  cap(
    "propostas",
    "O que é uma proposta da inteligência",
    "Uma sugestão. Nada sai sozinho.",
    ["proposta", "aceitar", "descartar", "sugestão"],
    [
      {
        tipo: "p",
        texto: "A inteligência sugere uma mudança. Você aceita ou descarta. Ela não gasta e não publica sem o seu ok.",
      },
      {
        tipo: "passos",
        itens: [
          "Leia o que ela quer mudar.",
          "Aceitar aplica.",
          "Descartar deixa como está.",
        ],
      },
      atalho("Abrir propostas", "/app/ai/proposals", "Propostas"),
    ],
  ),
  cap(
    "execucoes",
    "Como ler as execuções",
    "Cada linha é uma vez em que a inteligência foi chamada.",
    ["execução", "erro", "respondeu", "pausou"],
    [
      {
        tipo: "passos",
        itens: [
          "A mais recente fica no topo.",
          "Erro mostra o motivo, sem a chave e sem o texto secreto.",
          "Se várias falharem seguidas, olhe a chave e se o canal está ligado.",
        ],
      },
      atalho("Abrir execuções", "/app/ai/runs", "Execuções"),
    ],
  ),
  cap(
    "uso",
    "Como ler o uso da inteligência",
    "O quanto a inteligência gastou no período. Não é a fatura do WhatsApp.",
    ["uso", "gasto", "modelo", "período", "fatura"],
    [
      {
        tipo: "passos",
        itens: [
          "Escolha o período.",
          "O número é o uso desta empresa, separado por modelo.",
          "Se estiver zerado, ninguém chamou a inteligência nesse intervalo.",
        ],
      },
      atalho("Abrir o uso", "/app/ai/usage", "Uso"),
    ],
  ),
  cap(
    "evolucao",
    "O que a evolução mostra",
    "O que a inteligência aprendeu e o que ainda falta. Não publica sozinha.",
    ["evolução", "aprendeu", "sugestão", "período"],
    [
      {
        tipo: "passos",
        itens: [
          "Leia o que mudou no período.",
          "O que pede ação tem um próximo passo escrito.",
          "Aceitar uma sugestão é uma decisão sua.",
        ],
      },
      atalho("Abrir a evolução", "/app/ai/evolution", "Evolução"),
    ],
  ),
  cap(
    "assessor",
    "O que o Meu Assessor recebe",
    "Aviso de mensagem nova, de resposta, ou de WhatsApp caído. Sem anexo.",
    ["assessor", "aviso", "whatsapp caído", "número"],
    [
      {
        tipo: "p",
        texto: "O aviso sai para os números cadastrados. Não anexa arquivo. Desligar o aviso não desliga o CRM.",
      },
      {
        tipo: "passos",
        itens: [
          "Confira o número de destino antes de ligar.",
          "Ligado manda o aviso. Desligado o CRM continua e o aviso para.",
          "WhatsApp caído é um aviso. A caixa de mensagens continua sendo a caixa.",
        ],
      },
      atalho("Abrir o Meu Assessor", "/app/integrations/assessor", "Meu Assessor"),
    ],
  ),
  cap(
    "facejus",
    "Como ligar o escritório",
    "O CRM lê o escritório. O assistente consulta. Não inventa prazo nem peça.",
    ["facejus", "escritório", "ligar", "consulta"],
    [
      {
        tipo: "p",
        texto: "Esta tela liga o escritório. O modelo pronto do escritório é outra tela, em Modelos prontos.",
      },
      {
        tipo: "passos",
        itens: [
          "Ligado: a consulta responde na conversa.",
          "Precisa de atenção: faça a ligação de novo.",
          "Desligado: o assistente não consulta o escritório e não inventa prazo.",
        ],
      },
      atalho("Abrir o Facejus", "/app/integrations/facejus", "Facejus"),
    ],
  ),
  cap(
    "webhooks",
    "O que é um webhook",
    "Um endereço seu que recebe um aviso quando algo acontece aqui.",
    ["webhook", "endereço", "https", "entrega", "erro"],
    [
      {
        tipo: "p",
        texto: "Você cadastra um endereço com https. Quando algo acontece, o sistema chama esse endereço.",
      },
      {
        tipo: "passos",
        itens: [
          "Cadastre o endereço com https.",
          "Ligado envia. Pausado guarda e não chama.",
          "Erro é a última entrega que não chegou. O resto do CRM continua.",
        ],
      },
      atalho("Abrir webhooks", "/app/webhooks", "Webhooks"),
    ],
  ),
  cap(
    "analise",
    "Como usar a análise",
    "O retrato da operação e uma conversa que só lê.",
    ["análise", "analise", "diagnóstico", "diagnostico", "perguntar", "fila", "funil"],
    [
      {
        tipo: "p",
        texto: "Os cartões e as barras são contados pelo sistema. O chat usa o modelo que a empresa já conectou para explicar. Ele não manda mensagem e não move o funil.",
      },
      {
        tipo: "passos",
        itens: [
          "Hoje, 7 dias ou 30 dias mudam leads novos, ganhos, perdidos, atrasos e quem está sem próximo passo.",
          "A fila e o funil aberto são de agora. O período não os refiltra.",
          "Embaixo da resposta aparece o que foi consultado. Sem modelo conectado, o retrato continua.",
        ],
      },
      atalho("Abrir a análise", "/app/analise", "Análise"),
    ],
  ),
  cap(
    "conectar",
    "Como ligar o ChatGPT e o Claude",
    "A porta MCP, em Configurações. O endereço, a chave de leitura e o passo a passo.",
    ["conectar", "mcp", "cursor", "chatgpt", "chave", "recado", "endereço"],
    [
      {
        tipo: "p",
        texto: "A porta fica em Configurações e se chama MCP. Não conecta o WhatsApp. A chave de leitura aparece uma vez e só lê. Quem pergunta aqui dentro usa Análise.",
      },
      {
        tipo: "passos",
        itens: [
          "Copie o endereço. Cada instalação tem o seu e termina em /api/mcp.",
          "Crie a chave. No Claude e no Cursor, cole o bloco. No ChatGPT, cole o endereço e o cabeçalho Authorization.",
          "O recado no fim da tela vai para o cliente sem a chave.",
        ],
      },
      atalho("Abrir MCP", "/app/settings/mcp", "MCP"),
    ],
  ),
  cap(
    "desempenho",
    "Como ler o desempenho",
    "Números desta empresa, no período que você escolher.",
    ["desempenho", "indicador", "7 dias", "30 dias", "hoje"],
    [
      {
        tipo: "p",
        texto: "Os números são desta empresa. Não comparam com outra empresa.",
      },
      {
        tipo: "passos",
        itens: [
          "Hoje, 7 dias ou 30 dias mudam a conta.",
          "O cartão colorido é o resumo. O detalhe fica abaixo.",
          "Se um número não carregar, o resto da tela continua.",
        ],
      },
      atalho("Abrir o desempenho", "/app/metrics", "Desempenho"),
    ],
  ),
  cap(
    "auditoria",
    "Como ler a auditoria",
    "Quando, quem e o quê. Não dá para apagar daqui.",
    ["auditoria", "quem", "quando", "mudança", "exportar"],
    [
      {
        tipo: "passos",
        itens: [
          "No computador é tabela. No celular cada linha vira cartão.",
          "Filtre por ação ou por data.",
          "Exportar baixa o que está filtrado.",
        ],
      },
      atalho("Abrir a auditoria", "/app/audit", "Auditoria"),
    ],
  ),
  cap(
    "perfil",
    "O que muda no perfil",
    "O seu nome. A senha fica em Segurança.",
    ["perfil", "nome", "e-mail", "como te chamam"],
    [
      {
        tipo: "passos",
        itens: [
          "Altere o nome.",
          "Salvar grava. Sair sem salvar descarta.",
          "O e-mail de acesso não muda nesta tela.",
        ],
      },
      atalho("Abrir o perfil", "/app/settings/profile", "Perfil"),
    ],
  ),
  cap(
    "seguranca",
    "Como proteger a conta",
    "Senha e verificação em duas etapas.",
    ["senha", "verificação", "código", "duas etapas", "segurança"],
    [
      {
        tipo: "p",
        texto: "Quem liga a verificação passa a provar na entrada, com o aplicativo de códigos. O código não chega por e-mail.",
      },
      {
        tipo: "passos",
        itens: [
          "Troque a senha se desconfiar do acesso.",
          "Ligar a verificação pede o aplicativo de códigos.",
          "Desligar a sua própria verificação pede a sessão já verificada.",
        ],
      },
      atalho("Abrir a segurança", "/app/settings/security", "Segurança"),
    ],
  ),
  cap(
    "notificacoes",
    "O que as notificações avisam",
    "O que chega para você. Desligar aqui não apaga o aviso dentro do sistema.",
    ["notificação", "aviso", "e-mail", "ligado"],
    [
      {
        tipo: "passos",
        itens: [
          "Ligado envia. Desligado fica só na tela.",
          "Salve antes de sair.",
          "O aviso de WhatsApp caído tem regra própria, no Meu Assessor.",
        ],
      },
      atalho("Abrir notificações", "/app/settings/notifications", "Notificações"),
    ],
  ),
  cap(
    "equipe",
    "Como chamar alguém para a equipe",
    "Convite, papel, e o que a pessoa pode ver.",
    ["equipe", "convite", "papel", "agente", "gerente", "administrador"],
    [
      {
        tipo: "passos",
        itens: [
          "Convide pelo e-mail.",
          "Agente atende. Gerente configura a operação. Administrador manda na empresa.",
          "Revogar tira o acesso. O histórico fica.",
        ],
      },
      atalho("Abrir a equipe", "/app/team", "Equipe"),
    ],
  ),
  cap(
    "distribuicao",
    "Como a conversa é entregue",
    "A entrada do atendimento. Cada porta abre uma tela: fila, IA, próximo passo, caixa e ajuda.",
    ["distribuição", "fila", "disponível", "próxima", "ia", "próximo passo", "sdr"],
    [
      {
        tipo: "passos",
        itens: [
          "Abra a porta do assunto. Cada tela trata de uma coisa só.",
          "Quem recebe a conversa: manual deixa na fila; automática entrega a quem está disponível.",
          "Como a IA atende: desligada, assistente, controlada ou automática.",
          "Próximo passo no card: começa desligado. Ligado, só preenche card sem passo.",
          "O ponto de interrogação explica a tela. Salvar vale para o que vier depois.",
        ],
      },
      atalho("Abrir a distribuição", "/app/settings/atendimento", "Distribuição"),
    ],
  ),
  cap(
    "organizacao",
    "O que é a organização",
    "A empresa deste acesso: o nome que a equipe vê.",
    ["organização", "empresa", "nome"],
    [
      {
        tipo: "passos",
        itens: [
          "O nome aparece para a equipe.",
          "Salvar vale na hora.",
          "Apagar a empresa não está nesta tela.",
        ],
      },
      atalho("Abrir a organização", "/app/settings/tenant", "Organização"),
    ],
  ),
  cap(
    "negocio",
    "O perfil do negócio",
    "O ramo e o jeito de atender. Os modelos prontos usam isto.",
    ["negócio", "ramo", "perfil", "locação", "clínica"],
    [
      {
        tipo: "passos",
        itens: [
          "Escolha o ramo mais próximo.",
          "Salvar não apaga o que você já escreveu no assistente.",
          "Dá para trocar depois. O quadro que já tem cartão continua na lista.",
        ],
      },
      atalho("Abrir o perfil do negócio", "/app/settings/business", "Perfil do negócio"),
    ],
  ),
  cap(
    "modelos",
    "Como usar um modelo pronto",
    "O ponto de partida de um ramo. Você revisa antes de publicar.",
    ["modelo pronto", "loja", "ativar", "ver modelo"],
    [
      {
        tipo: "p",
        texto: "Um modelo traz o assistente, o quadro e os textos de um ramo. Ativar copia para a sua empresa. Não liga sozinho no WhatsApp e não manda mensagem.",
      },
      {
        tipo: "passos",
        itens: [
          "Abra o modelo e leia o que ele faz.",
          "Ativar cria o que falta e não apaga o que vocês já tinham.",
          "Depois abra Meu modelo e conclua os passos. Publique o assistente quando o texto estiver do seu jeito.",
        ],
      },
      atalho("Abrir a loja", "/app/modelos-prontos", "Modelos prontos"),
    ],
  ),
  cap(
    "meu-modelo",
    "O que é o Meu modelo",
    "O que esta empresa já usa, e o que ainda falta ligar.",
    ["meu modelo", "checklist", "pronto para trabalhar", "quatro passos"],
    [
      {
        tipo: "passos",
        itens: [
          "Veja o que está ativo.",
          "O que falta aparece com o próximo passo.",
          "Ajustar abre a tela daquela peça. Desativar fica no rodapé e não apaga o quadro.",
        ],
      },
      atalho("Abrir Meu modelo", "/app/meu-modelo", "Meu modelo"),
    ],
  ),
  cap(
    "perfil-negocio",
    "Como o negócio se apresenta",
    "Nome, ramo e o que o cliente precisa saber. O assistente lê isto.",
    ["apresentação", "balcão", "ficha da empresa"],
    [
      {
        tipo: "passos",
        itens: [
          "Preencha com a frase que você diria no balcão.",
          "Salvar passa a valer nas próximas respostas.",
          "Campo vazio não inventa dado.",
        ],
      },
      atalho("Abrir a ficha", "/app/settings/perfil", "Como o negócio se apresenta"),
    ],
  ),
  cap(
    "marca",
    "O que a marca muda",
    "Nome, logo e cor desta instalação.",
    ["marca", "logo", "cor", "nome"],
    [
      {
        tipo: "p",
        texto: "A cor vale nas telas. O logo aparece na entrada. Se a imagem falhar, a tela abre mesmo assim. O documento de dados pessoais não leva a marca de quem revende.",
      },
      atalho("Abrir a marca", "/app/settings/marca", "Marca"),
    ],
  ),
  cap(
    "cobranca",
    "O que a tela de cobrança mostra",
    "O estado da conta desta instalação. Daqui não sai boleto nem PIX.",
    ["cobrança", "billing", "boleto", "pix", "conta"],
    [
      {
        tipo: "p",
        texto: "Leia o estado. Quem cobra é o canal configurado, não esta tela. Dúvida de pagamento fica com quem instalou.",
      },
      atalho("Abrir a cobrança", "/app/settings/billing", "Cobrança"),
    ],
  ),
  cap(
    "lgpd",
    "O que é um pedido de dados",
    "A pessoa pede para ver ou anonimizar os dados dela.",
    ["lgpd", "dados", "exportar", "anonimizar", "pedido"],
    [
      {
        tipo: "p",
        texto: "O texto legal desta tela não muda. O prazo continua o da lei.",
      },
      {
        tipo: "passos",
        itens: [
          "Recebido é o pedido que chegou.",
          "Exportar entrega a cópia. Anonimizar troca o nome e tira a mídia.",
          "Anonimizar não volta atrás.",
        ],
      },
      atalho("Abrir os pedidos", "/app/lgpd/requests", "Pedidos de dados"),
    ],
  ),
  cap(
    "tokens",
    "Para que serve um token",
    "Uma chave para outro sistema falar com este. Aparece inteira uma vez.",
    ["token", "chave de api", "revogar", "copiar"],
    [
      {
        tipo: "passos",
        itens: [
          "Crie, copie e guarde fora daqui.",
          "Revogar corta o acesso na hora.",
          "Não cole a chave em endereço de site.",
        ],
      },
      atalho("Abrir os tokens", "/app/settings/api-tokens", "Tokens"),
    ],
  ),
  cap(
    "como-usar",
    "Como usar este manual",
    "Índice, busca, e um capítulo por tela.",
    ["manual", "busca", "índice", "capítulo", "livro"],
    [
      {
        tipo: "p",
        texto: "O livro ao lado do título de cada tela abre o capítulo dela. O ponto de interrogação é o resumo, em poucos passos.",
      },
      {
        tipo: "passos",
        itens: [
          "No índice, escolha um assunto ou digite uma palavra.",
          "A busca mostra o trecho em que a palavra aparece e abre aquele capítulo.",
          "Cada capítulo é uma página. Voltar ao índice não perde o que você leu: é só outro capítulo.",
        ],
      },
      atalho("Abrir o índice", "/app/manual", "Índice"),
    ],
  ),
  cap(
    "entrar",
    "Como entrar",
    "E-mail e senha desta instalação.",
    ["entrar", "login", "senha", "e-mail"],
    [
      {
        tipo: "passos",
        itens: [
          "Digite o e-mail e a senha.",
          "Se esqueceu a senha, use Recuperar.",
          "Se a verificação estiver ligada, o próximo passo pede o código do aplicativo.",
          "Convite entra pelo link do e-mail. Não crie outra empresa.",
        ],
      },
    ],
  ),
  cap(
    "criar-conta",
    "Como criar a conta",
    "O seu acesso. A empresa nasce no primeiro acesso.",
    ["criar conta", "cadastro", "e-mail", "senha"],
    [
      {
        tipo: "passos",
        itens: [
          "Use um e-mail que você abre.",
          "A senha é a deste sistema. Pelo menos 8 caracteres.",
          "Depois entre e siga o primeiro acesso.",
        ],
      },
    ],
  ),
  cap(
    "convite",
    "Como aceitar o convite",
    "A empresa e o papel já foram escolhidos. Você cria a senha.",
    ["convite", "aceitar", "link", "expirou"],
    [
      {
        tipo: "passos",
        itens: [
          "Abra no mesmo e-mail que recebeu o convite.",
          "Crie a senha.",
          "Se o link expirou, peça outro. Não crie uma empresa nova.",
        ],
      },
    ],
  ),
  cap(
    "senha",
    "Como recuperar a senha",
    "O link chega no e-mail. Vale por um tempo e só funciona uma vez.",
    ["recuperar", "esqueci", "link", "senha nova"],
    [
      {
        tipo: "passos",
        itens: [
          "Peça o link.",
          "Abra o e-mail e escolha a senha nova.",
          "Volte e entre com ela.",
        ],
      },
    ],
  ),
  cap(
    "verificacao",
    "Como confirmar o código",
    "O código sai do aplicativo de verificação, não do e-mail.",
    ["código", "seis números", "verificação", "autenticador"],
    [
      {
        tipo: "passos",
        itens: [
          "Abra o aplicativo de códigos.",
          "Digite os seis números.",
          "Se o celular trocou, quem administra a empresa gera outro.",
        ],
      },
    ],
  ),
];

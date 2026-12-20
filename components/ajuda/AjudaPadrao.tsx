"use client";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";

export const TELAS = {
  bots: {
    titulo: "Como usar os bots",
    texto: "O bot é o menu 1, 2, 3 do WhatsApp e os recados automáticos. Ligado responde. Pausado existe, mas não fala. Erro pede uma olhada antes de publicar de novo.",
    passos: [
      "Crie o menu da primeira mensagem ou um recado para quem sumiu.",
      "Publicar liga. Desativar pausa sem apagar o desenho.",
      "Se a pessoa pedir para parar, o sistema para sozinho.",
    ],
    capitulo: "follow-up",
  },
  conhecimento: {
    titulo: "Como ensinar o assistente",
    texto: "O que você coloca aqui é o que o assistente pode consultar ao responder. Sem documento, ele só sabe o que está escrito na ficha dele.",
    passos: [
      "Envie um arquivo ou cole um texto da empresa.",
      "Espere ficar pronto antes de testar a resposta.",
      "Apagar tira esse conhecimento das próximas respostas.",
    ],
    capitulo: "conhecimento",
  },
  roteadores: {
    titulo: "Como funciona um roteador",
    texto: "O roteador lê o que a pessoa quer e entrega a conversa para o assistente certo, num número de WhatsApp.",
    passos: [
      "Ligado está no número. Pausado não entrega conversa.",
      "Cada roteador aponta para um canal.",
      "O assistente de reserva atende quando nenhum outro serve.",
    ],
    capitulo: "roteadores",
  },
  chaves: {
    titulo: "Como colocar a chave da IA",
    texto: "A conta de inteligência é sua. Você cola a chave aqui. Ela fica guardada e não aparece de novo na tela.",
    passos: [
      "Pegue a chave no site da Anthropic, da OpenAI ou do Google.",
      "Cole aqui e salve. O nome fica; o segredo não.",
      "Sem chave, o assistente não consegue responder.",
    ],
    capitulo: "chaves",
  },
  provedores: {
    titulo: "O que é um provedor",
    texto: "Provedor é de onde vem a inteligência: Anthropic, OpenAI ou Google. Aqui você vê qual está em uso.",
    passos: [
      "Ligado é o que responde agora.",
      "Pausado está cadastrado e não é o da vez.",
      "Erro significa que a última chamada falhou.",
    ],
    capitulo: "provedores",
  },
  memoria: {
    titulo: "O que a memória guarda",
    texto: "São regras que todos os assistentes desta empresa seguem, em qualquer conversa.",
    passos: [
      "Escreva uma regra curta, do jeito que você falaria com um colega novo.",
      "Salvar passa a valer nas próximas respostas.",
      "Apagar tira a regra. O que já foi dito continua no histórico.",
    ],
    capitulo: "memoria",
  },
  skills: {
    titulo: "O que é uma skill",
    texto: "Skill é uma habilidade que o assistente só usa quando a conversa pede. Instalada está disponível. Fora da lista, não.",
    passos: [
      "Instale uma pronta ou envie a sua.",
      "O assistente carrega a skill na hora, sem você escolher no meio da conversa.",
      "Remover tira a habilidade das próximas respostas.",
    ],
    capitulo: "skills",
  },
  casos: {
    titulo: "Quando nasce um caso",
    texto: "A inteligência abre um caso quando trava em algo que só uma pessoa resolve. A conversa com o cliente continua.",
    passos: [
      "Aberto pede a sua resposta.",
      "Respondido volta para a inteligência continuar.",
      "Abra o caso, escreva o que falta e envie.",
    ],
    capitulo: "casos",
  },
  alertas: {
    titulo: "O que chega nesta lista",
    texto: "Alertas são os pontos em que a inteligência pediu uma pessoa. Não é a caixa de mensagens.",
    passos: [
      "Aberto ainda espera alguém.",
      "Resolvido já teve resposta.",
      "Abra o alerta, leia o que travou e responda.",
    ],
    capitulo: "alertas",
  },
  propostas: {
    titulo: "O que é uma proposta da IA",
    texto: "A inteligência sugere uma mudança. Nada sai sozinho: você aceita ou descarta.",
    passos: [
      "Leia o que ela quer mudar.",
      "Aceitar aplica. Descartar deixa como está.",
      "Ela não gasta e não publica sem o seu ok.",
    ],
    capitulo: "propostas",
  },
  execucoes: {
    titulo: "Como ler as execuções",
    texto: "Cada linha é uma vez em que a inteligência foi chamada. Dá para ver se respondeu, se pausou ou se deu erro.",
    passos: [
      "A mais recente fica no topo.",
      "Erro mostra o motivo, sem a chave e sem o texto secreto.",
      "Se várias falharem seguidas, olhe a chave e o canal.",
    ],
    capitulo: "execucoes",
  },
  uso: {
    titulo: "Como ler o uso",
    texto: "Aqui está o quanto a inteligência gastou no período, separado por modelo. Não é a fatura do WhatsApp.",
    passos: [
      "Escolha o período.",
      "O número é o uso desta empresa.",
      "Se estiver zerado, ninguém chamou a inteligência nesse intervalo.",
    ],
    capitulo: "uso",
  },
  conexoes: {
    titulo: "Qual caminho usar",
    texto: "Toque no caminho. A lista abre embaixo. O QR liga o celular e não é a API oficial. A comparação fica em O que muda entre os caminhos, na própria página.",
    passos: [
      "Escolha o botão do caminho que você tem.",
      "Ligado está pronto para receber. Desligado não recebe mensagem.",
      "Se precisar da diferença, abra O que muda entre os caminhos.",
    ],
    capitulo: "conexoes",
  },
  instagram: {
    titulo: "O que esta tela do Instagram faz",
    texto: "São três abas: Posts, Publicar e Anúncios. Não é a tela de ligar o WhatsApp e não pede o código do celular.",
    passos: [
      "Posts mostra a conta. Se nada estiver ligado, o botão leva a Conexões, na aba Instagram.",
      "Publicar guarda o texto. Guardar não publica no Instagram.",
      "Anúncios lê o que a Meta já mostra. Daqui não se cria anúncio e não se gasta.",
    ],
    capitulo: "instagram",
  },
  moope: {
    titulo: "Como ligar a locadora",
    texto: "Aqui o CRM lê a locadora: cliente, veículo e o que a operação já sabe. Não emite boleto daqui.",
    passos: [
      "Ligado consulta a locadora na conversa.",
      "Precisa de atenção pede a chave ou o endereço.",
      "Desligado o assistente não consulta a frota.",
    ],
    capitulo: "moope",
  },
  facejus: {
    titulo: "Como ligar o escritório",
    texto: "Aqui o CRM lê o escritório. O assistente consulta. Não inventa prazo nem peça.",
    passos: [
      "Ligado a consulta responde na conversa.",
      "Precisa de atenção pede a conexão de novo.",
      "Desligado não consulta o escritório.",
    ],
    capitulo: "facejus",
  },
  assessor: {
    titulo: "O que o Meu Assessor recebe",
    texto: "O aviso sai quando chega mensagem nova, quando respondem ou quando o WhatsApp cai. Não anexa arquivo.",
    passos: [
      "Ligado manda o aviso para os números cadastrados.",
      "Confira se o número de destino está certo antes de ligar.",
      "Desligado o CRM continua; o aviso para.",
    ],
    capitulo: "assessor",
  },
  webhooks: {
    titulo: "O que é um webhook",
    texto: "É um endereço seu que recebe um aviso quando algo acontece aqui. Se o endereço falha, o aviso fica em erro.",
    passos: [
      "Cadastre o endereço com https.",
      "Ligado envia. Pausado guarda e não chama.",
      "Erro é a última entrega que não chegou.",
    ],
    capitulo: "webhooks",
  },
  analise: {
    titulo: "Como usar a análise",
    texto: "O retrato é contado pelo sistema. O chat explica, com o modelo que você conectou, e não mexe na operação.",
    passos: [
      "Hoje, 7 dias ou 30 dias mudam os cartões do período. A fila e o funil aberto são de agora.",
      "Pergunte em conversa. Embaixo da resposta aparece o que foi consultado.",
      "Para o ChatGPT ou o Claude lerem de fora, o endereço e a chave ficam em Configurações, na porta MCP.",
    ],
    capitulo: "analise",
  },
  conectar: {
    titulo: "Como ligar o ChatGPT e o Claude",
    texto: "A porta MCP fica em Configurações. Não é a tela de conectar o WhatsApp. A chave de leitura aparece uma vez e só lê.",
    passos: [
      "Copie o endereço. Cada instalação tem o seu e termina em /api/mcp.",
      "Crie a chave. No Claude e no Cursor, cole o bloco. No ChatGPT, cole o endereço e o cabeçalho Authorization.",
      "Em Tokens de API, o último uso deixa de ser Nunca quando alguém pergunta de verdade.",
    ],
    capitulo: "conectar",
  },
  desempenho: {
    titulo: "Como ler o desempenho",
    texto: "Os números são desta empresa, no período que você escolher. Não comparam com outra empresa.",
    passos: [
      "Hoje, 7 dias ou 30 dias mudam a conta.",
      "O cartão colorido é o resumo. O detalhe fica abaixo.",
      "Se um número não carregar, o resto da tela continua.",
    ],
    capitulo: "desempenho",
  },
  evolucao: {
    titulo: "O que a evolução mostra",
    texto: "É o que a inteligência aprendeu e o que ainda falta. Não publica nada sozinha.",
    passos: [
      "Leia o que mudou no período.",
      "O que pede ação tem um próximo passo escrito.",
      "Aceitar uma sugestão é uma decisão sua.",
    ],
    capitulo: "evolucao",
  },
  auditoria: {
    titulo: "Como ler a auditoria",
    texto: "Cada linha é uma mudança que alguém fez: quando, quem e o quê. Não dá para apagar daqui.",
    passos: [
      "No computador é tabela. No celular cada linha vira cartão.",
      "Filtre por ação ou por data.",
      "Exportar baixa o que está filtrado.",
    ],
    capitulo: "auditoria",
  },
  perfil: {
    titulo: "O que muda no perfil",
    texto: "Nome e como o sistema te chama. A senha fica em Segurança.",
    passos: ["Altere o que quiser.", "Salvar grava. Sair sem salvar descarta.", "O e-mail de acesso não muda nesta tela."],
    capitulo: "perfil",
  },
  seguranca: {
    titulo: "Como proteger a conta",
    texto: "Senha e verificação em duas etapas. Quem liga a verificação passa a provar na entrada.",
    passos: [
      "Troque a senha se desconfiar do acesso.",
      "Ligar a verificação pede o aplicativo de códigos.",
      "Desligar a sua própria verificação pede a sessão já verificada.",
    ],
    capitulo: "seguranca",
  },
  notificacoes: {
    titulo: "O que esta tela avisa",
    texto: "Escolha o que chega para você. Desligar aqui não apaga o aviso dentro do CRM.",
    passos: ["Ligado envia. Desligado fica só na tela.", "Salve antes de sair.", "O aviso de WhatsApp caído tem regra própria."],
    capitulo: "notificacoes",
  },
  equipe: {
    titulo: "Como chamar alguém",
    texto: "Convite cria o acesso. O papel define o que a pessoa pode ver e mudar.",
    passos: [
      "Convide pelo e-mail.",
      "Agente atende. Gerente configura a operação. Administrador manda na empresa.",
      "Revogar tira o acesso. O histórico fica.",
    ],
    capitulo: "equipe",
  },
  distribuicao: {
    titulo: "Por onde começar no atendimento",
    texto: "Esta é a entrada. Cada porta abre uma tela de um assunto. Nada se mistura no mesmo formulário.",
    passos: [
      "Escolha a porta do que você quer mudar.",
      "Leia o quadro verde e o quadro cinza antes de salvar.",
      "O ponto de interrogação de cada tela explica o passo a passo.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-fila": {
    titulo: "Quem pega a conversa nova",
    texto: "Manual deixa na fila para alguém clicar. Automática entrega para quem está disponível. Não muda conversa que já tem dono.",
    passos: [
      "Escolha Manual se a equipe pega da fila.",
      "Escolha Automática se a conversa deve chegar já com um dono.",
      "Salvar vale para a próxima conversa.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-visibilidade": {
    titulo: "O que o atendente enxerga",
    texto: "Isto vale só para o papel Atendente. Gerente e administrador continuam vendo tudo.",
    passos: [
      "Todos veem tudo: qualquer um abre a conversa do colega.",
      "Os seus, mais os sem dono: vê a própria carteira e a fila.",
      "Só os seus: não vê nem a fila. Combine com a distribuição automática.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-ia": {
    titulo: "O que a IA pode fazer",
    texto: "O modo da IA não troca o dono da conversa. Ele diz se a inteligência sugere, pede confirmação, ou responde sozinha.",
    passos: [
      "Desligada: a IA não participa.",
      "Assistente: sugere, e a pessoa decide o envio.",
      "Automática: responde o que foi autorizado. Salve para valer.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-sdr": {
    titulo: "O próximo passo no card",
    texto: "O assistente combina o que fazer depois. Este comando diz se esse combinado entra no card sozinho. Começa desligado.",
    passos: [
      "Desligado: uma pessoa aprova o passo, como hoje.",
      "Ligado: o passo entra só se o card ainda estiver vazio.",
      "Passo escrito por uma pessoa não é trocado.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-caixa": {
    titulo: "Recomeçar a caixa",
    texto: "Zerar guarda o histórico. Limpar apaga as conversas. Só o administrador faz isso, e as duas pedem confirmação de novo.",
    passos: [
      "Zerar fecha o que está aberto e manda para Fechadas.",
      "Limpar apaga. Use só quando tiver certeza.",
      "Isto não muda quem recebe a próxima conversa.",
    ],
    capitulo: "distribuicao",
  },
  "atendimento-ajuda": {
    titulo: "Como usar a ajuda",
    texto: "Esta tela explica cada porta. Ela não salva configuração. Para mudar algo, abra a porta do assunto.",
    passos: [
      "Leia o assunto que você precisa.",
      "Abra a porta correspondente para salvar.",
      "A ajuda pública pode ser mandada para alguém da equipe, sem login.",
    ],
    capitulo: "distribuicao",
  },
  organizacao: {
    titulo: "O que é a organização",
    texto: "É a empresa deste acesso: nome e o que vale para todo mundo aqui dentro.",
    passos: ["O nome aparece para a equipe.", "Salvar vale na hora.", "Apagar a empresa não está nesta tela."],
    capitulo: "organizacao",
  },
  negocio: {
    titulo: "O perfil do negócio",
    texto: "É o ramo e o jeito de atender. Os modelos prontos usam isto para sugerir o ponto de partida.",
    passos: ["Escolha o ramo mais próximo.", "Salvar não apaga o que você já escreveu no assistente.", "Dá para trocar depois."],
    capitulo: "negocio",
  },
  modelos: {
    titulo: "Como usar um modelo pronto",
    texto: "Um modelo traz o assistente, o funil e os textos de um ramo. Você revisa antes de publicar.",
    passos: [
      "Abra o modelo e leia o que ele faz.",
      "Aplicar copia para a sua empresa. Não liga sozinho no WhatsApp.",
      "Publique o assistente quando o texto estiver do seu jeito.",
    ],
    capitulo: "modelos",
  },
  meuModelo: {
    titulo: "O que é o meu modelo",
    texto: "É o recorte do que esta empresa já usa: funil, assistente e textos. Serve para ver o conjunto, não para apagar.",
    passos: ["Veja o que está ativo.", "O que falta aparece com o próximo passo.", "Ajustar abre a tela daquela peça."],
    capitulo: "meu-modelo",
  },
  perfilNegocio: {
    titulo: "Como o negócio se apresenta",
    texto: "Nome, ramo e o que o cliente precisa saber. O assistente lê isto quando responde.",
    passos: ["Preencha com a frase que você diria no balcão.", "Salvar passa a valer nas próximas respostas.", "Campo vazio não inventa dado."],
    capitulo: "perfil-negocio",
  },
  marca: {
    titulo: "O que a marca muda",
    texto: "Nome, logo e cor desta instalação. O documento de dados pessoais não leva a marca de quem revende.",
    passos: ["A cor vale nas telas.", "O logo aparece na entrada.", "Se a imagem falhar, a tela abre mesmo assim, no padrão."],
    capitulo: "marca",
  },
  cobranca: {
    titulo: "O que esta tela mostra",
    texto: "O estado da conta desta instalação. Daqui não sai boleto nem PIX.",
    passos: ["Leia o estado antes de qualquer ação.", "Quem cobra é o canal configurado, não esta tela.", "Dúvida de pagamento fica com quem instalou."],
    capitulo: "cobranca",
  },
  lgpd: {
    titulo: "O que é um pedido de dados",
    texto: "A pessoa pede para ver ou anonimizar os dados dela. O texto legal desta tela não muda. O prazo continua o da lei.",
    passos: [
      "Recebido é o pedido que chegou.",
      "Exportar entrega a cópia. Anonimizar troca o nome e tira a mídia.",
      "Anonimizar não volta atrás.",
    ],
    capitulo: "lgpd",
  },
  tokens: {
    titulo: "Para que serve um token",
    texto: "É uma chave para outro sistema falar com este CRM. A chave inteira aparece uma vez. Depois fica só o rastro.",
    passos: [
      "Crie, copie e guarde fora daqui.",
      "Revogar corta o acesso na hora.",
      "Não cole a chave em endereço de site.",
    ],
    capitulo: "tokens",
  },
  manual: {
    titulo: "Como usar o manual",
    texto: "Digite uma palavra. O manual mostra o trecho e abre o capítulo. O livro de cada tela abre o capítulo dela, não o de outra.",
    passos: ["Escolha um assunto no índice ou digite o que você quer fazer.", "Abra o capítulo. Ele é uma página só.", "Volte ao índice para procurar outra coisa."],
    capitulo: "como-usar",
  },
  entrar: {
    titulo: "Como entrar",
    texto: "Use o e-mail e a senha desta instalação. Se a verificação estiver ligada, o próximo passo pede o código.",
    passos: ["Digite o e-mail e a senha.", "Se esqueceu a senha, use Recuperar.", "O convite entra por outro caminho, o do e-mail que você recebeu."],
    capitulo: "entrar",
  },
  criarConta: {
    titulo: "Como criar a conta",
    texto: "Isto cria o seu acesso. A empresa nasce no primeiro acesso, não nesta tela.",
    passos: ["Use um e-mail que você abre.", "A senha é a deste sistema.", "Depois entre e siga o primeiro acesso."],
    capitulo: "criar-conta",
  },
  convite: {
    titulo: "Como aceitar o convite",
    texto: "O convite já escolheu a empresa e o papel. Você só cria a senha.",
    passos: ["Abra no mesmo e-mail que recebeu o convite.", "Crie a senha.", "Se o link expirou, peça outro. Não crie uma empresa nova."],
    capitulo: "convite",
  },
  senha: {
    titulo: "Como recuperar a senha",
    texto: "O link chega no e-mail. Ele vale por um tempo e só funciona uma vez.",
    passos: ["Peça o link.", "Abra o e-mail e escolha a senha nova.", "Volte e entre com ela."],
    capitulo: "senha",
  },
  verificacao: {
    titulo: "Como confirmar o código",
    texto: "O código sai do aplicativo de verificação, não do e-mail. Sem ele, esta sessão não entra.",
    passos: ["Abra o aplicativo.", "Digite os seis números.", "Se o celular trocou, quem administra a empresa gera outro."],
    capitulo: "verificacao",
  },
  primeiroAcesso: {
    titulo: "O que o primeiro acesso faz",
    texto: "São os passos para a empresa começar: quem atende, o canal e o assistente. Dá para sair e voltar. O que já foi salvo fica.",
    passos: ["Siga a ordem da tela.", "Pular deixa aquela parte para depois.", "No fim você cai na caixa ou no início."],
    capitulo: "primeiro-acesso",
  },
} as const;

export type IdDaAjuda = keyof typeof TELAS;

export function AjudaPadrao({
  id,
  tom = "faixa",
}: {
  id: IdDaAjuda;
  tom?: "superficie" | "faixa";
}) {
  const tela = TELAS[id];
  return (
    <AjudaDaTela
      tom={tom}
      testid={`ajuda-${id}`}
      titulo={tela.titulo}
      texto={tela.texto}
      passos={tela.passos}
      capitulo={tela.capitulo}
    />
  );
}

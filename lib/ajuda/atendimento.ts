/**
 * Ajuda pública do atendimento. Sem nome de produto e sem nome de cliente:
 * a página é para quem opera, e o comercial pode mandar o link.
 */
export const CAMINHO_DA_AJUDA_PUBLICA = "/ajuda/atendimento";
export const PDF_DA_AJUDA_PUBLICA = "/ajuda/atendimento.pdf";
export const ROTULO_DA_AJUDA_PUBLICA = "Como funciona o atendimento";

export const TELAS_DA_AJUDA = [
  { arquivo: "01-hub.png", titulo: "A entrada: escolha a porta", cor: "#1e3a5f" },
  { arquivo: "02-quem-recebe.png", titulo: "Quem recebe a conversa", cor: "#0f766e" },
  { arquivo: "03-ia.png", titulo: "Como a IA atende", cor: "#6d28d9" },
  { arquivo: "04-proximo-passo.png", titulo: "Próximo passo no card", cor: "#b45309" },
  { arquivo: "05-caixa.png", titulo: "Recomeçar a caixa", cor: "#b91c1c" },
  { arquivo: "06-ajuda.png", titulo: "Ajuda dentro do sistema", cor: "#1d4ed8" },
  { arquivo: "07-ajuda-popup.png", titulo: "O ponto de interrogação", cor: "#0369a1" },
  { arquivo: "08-ajuda-publica.png", titulo: "Esta página de ajuda", cor: "#1e3a5f" },
] as const;

export const VISUAL_DA_SECAO: Record<
  string,
  { icone: string; cor: string; fundo: string; faixa: string }
> = {
  entrada: { icone: "1", cor: "#1e3a5f", fundo: "#e8eef6", faixa: "#1e3a5f" },
  fila: { icone: "2", cor: "#0f766e", fundo: "#e6f4f1", faixa: "#0f766e" },
  ia: { icone: "3", cor: "#6d28d9", fundo: "#f3e8ff", faixa: "#6d28d9" },
  sdr: { icone: "4", cor: "#b45309", fundo: "#fff4e5", faixa: "#b45309" },
  caixa: { icone: "5", cor: "#b91c1c", fundo: "#fdecec", faixa: "#b91c1c" },
  ajuda: { icone: "?", cor: "#1d4ed8", fundo: "#e8f0fe", faixa: "#1d4ed8" },
};

export const SECOES_DA_AJUDA = [
  {
    id: "entrada",
    titulo: "Por onde começar",
    resumo:
      "Atendimento não é um formulário só. É uma entrada com portas. Cada porta abre uma tela de um assunto.",
    passos: [
      "Entre em Configurações e abra Distribuição de atendimento.",
      "Leia o que está escrito em cada porta. O selo Agora mostra o que vale hoje.",
      "Abra só a porta do que você quer mudar. Salve nessa tela.",
    ],
  },
  {
    id: "fila",
    titulo: "Quem recebe a conversa",
    resumo:
      "Manual: a conversa nova espera alguém clicar. Automática: o sistema entrega para quem está disponível, em rodízio.",
    passos: [
      "Escolha Manual se a equipe prefere pegar da fila.",
      "Escolha Automática se a conversa deve chegar já com um dono.",
      "Diga o que o atendente enxerga: tudo, os seus mais os sem dono, ou só os seus.",
      "Se marcar Só os seus junto com Manual, ninguém vê a fila. A tela avisa antes de salvar.",
      "A data da fila esconde conversa antiga da fila. Nada é apagado.",
    ],
  },
  {
    id: "ia",
    titulo: "Como a IA atende",
    resumo:
      "O modo da IA diz o que a inteligência pode fazer. Não diz quem é o dono da conversa.",
    passos: [
      "Desligada: a IA não participa.",
      "Assistente: a IA sugere. A pessoa decide o que enviar.",
      "Controlada: a IA pode agir no que foi permitido, com confirmação quando precisa.",
      "Automática: a IA responde e executa o que foi autorizado.",
      "Salve o modo. O quadro de baixo mostra o que está configurado e o que está valendo de fato.",
    ],
  },
  {
    id: "sdr",
    titulo: "Próximo passo no card",
    resumo:
      "SDR aqui é o combinado depois da conversa: ligar amanhã, mandar proposta, esperar documento. O comando começa desligado.",
    passos: [
      "Desligado: o assistente propõe, e uma pessoa aprova antes de ir para o card.",
      "Ligado: se o card ainda não tem próximo passo, o combinado entra nele.",
      "Passo que uma pessoa já escreveu não é trocado.",
      "O card não vai sozinho para ganho ou perda.",
      "Desligar devolve o fluxo de aprovação. O histórico fica.",
    ],
  },
  {
    id: "caixa",
    titulo: "Recomeçar a caixa",
    resumo:
      "Só o administrador vê esta porta. Serve quando a caixa precisa recomeçar, não no dia a dia.",
    passos: [
      "Zerar fecha o que ainda está aberto e guarda o histórico em Fechadas.",
      "Limpar apaga as conversas. Use só quando tiver certeza.",
      "As duas pedem confirmação de novo.",
      "O mesmo cuidado abre pela engrenagem da caixa de entrada.",
    ],
  },
  {
    id: "ajuda",
    titulo: "Onde tirar dúvida",
    resumo:
      "O ponto de interrogação ao lado do título abre um quadro curto. O livro abre o manual daquela tela.",
    passos: [
      "Toque no ? quando quiser o passo a passo daquela tela.",
      "Toque no livro quando quiser o capítulo completo.",
      "A ajuda pública pode ser aberta sem entrar no sistema, para mandar a alguém da equipe.",
    ],
  },
] as const;

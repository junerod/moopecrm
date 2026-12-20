/**
 * As portas do hub de atendimento. Cada uma abre UMA tela, com um assunto.
 * O menu continua apontando para o hub: daqui a pessoa escolhe o que ajustar.
 */
export const PORTAS_DO_ATENDIMENTO = [
  {
    id: "quem-recebe",
    href: "/app/settings/atendimento/quem-recebe",
    titulo: "Quem recebe a conversa",
    texto:
      "Escolha se a conversa nova fica na fila para alguém pegar, ou se o sistema entrega sozinho. Também diz o que cada atendente enxerga.",
    oQueFazer: "Marque o jeito da fila e salve. Vale para a próxima conversa.",
  },
  {
    id: "ia",
    href: "/app/settings/atendimento/ia",
    titulo: "Como a IA atende",
    texto:
      "Diz se a inteligência só sugere, se pede confirmação, ou se responde sozinha. Não muda quem é o dono da conversa.",
    oQueFazer: "Escolha o modo e toque em Salvar modo da IA.",
  },
  {
    id: "proximo-passo",
    href: "/app/settings/atendimento/proximo-passo",
    titulo: "Próximo passo no card",
    texto:
      "O assistente combina o que fazer depois. Aqui você decide se esse combinado entra no card sozinho, ou se uma pessoa aprova antes.",
    oQueFazer: "Começa desligado. Ligue só quando a equipe quiser o passo no card sem aprovar.",
  },
  {
    id: "caixa",
    href: "/app/settings/atendimento/caixa",
    titulo: "Recomeçar a caixa",
    texto:
      "Zera a fila e guarda o histórico, ou apaga as conversas. Só o administrador vê esta porta. As duas ações pedem confirmação de novo.",
    oQueFazer: "Use quando a caixa estiver bagunçada. Leia o aviso antes de confirmar.",
    soAdmin: true,
  },
  {
    id: "ajuda",
    href: "/app/settings/atendimento/ajuda",
    titulo: "Ajuda do atendimento",
    texto:
      "Explica cada porta em linguagem simples: o que muda, o que não muda, e o que fazer no dia a dia.",
    oQueFazer: "Abra quando não souber qual porta usar.",
  },
] as const;

export type IdDaPorta = (typeof PORTAS_DO_ATENDIMENTO)[number]["id"];

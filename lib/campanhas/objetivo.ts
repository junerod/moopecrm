import type { ObjetivoDaCampanha } from "@/lib/campanhas/tipos";

export interface CardDeObjetivo {
  id: ObjetivoDaCampanha;
  titulo: string;
  descricao: string;
  rascunho: string;
  dicasDeModelo: string[];
}

export const CARDS_DE_OBJETIVO: CardDeObjetivo[] = [
  {
    id: "promocao",
    titulo: "Oferecer algo",
    descricao: "Desconto, condição ou novidade.",
    rascunho:
      "Oi {{nome}}, separei uma condição especial para você. Quer que eu te mostre o que cabe agora?",
    dicasDeModelo: ["oferta", "condições", "novidade", "frota"],
  },
  {
    id: "reativacao",
    titulo: "Chamar quem sumiu",
    descricao: "Quem parou de comprar ou alugar.",
    rascunho:
      "Oi {{nome}}, faz um tempo que não nos falamos. Quando quiser de novo, é só responder esta mensagem.",
    dicasDeModelo: ["volte", "alugar", "antigos", "nova locação"],
  },
  {
    id: "followup",
    titulo: "Retomar um orçamento",
    descricao: "Proposta ou conversa que ficou em aberto.",
    rascunho:
      "Oi {{nome}}, seu orçamento ainda está em aberto. Posso te ajudar a fechar ou ajustar alguma coisa?",
    dicasDeModelo: ["orçamento", "aberto", "renovação", "prorrogação"],
  },
  {
    id: "aviso",
    titulo: "Dar um aviso",
    descricao: "Um comunicado, sem tom de venda.",
    rascunho:
      "Oi {{nome}}, passando um aviso importante. Qualquer dúvida, é só responder aqui.",
    dicasDeModelo: ["aviso", "renovação", "prorrogação"],
  },
  {
    id: "pesquisa",
    titulo: "Perguntar como foi",
    descricao: "Uma pergunta curta sobre a experiência.",
    rascunho: "Oi {{nome}}, como foi sua experiência com a gente? Sua resposta nos ajuda a melhorar.",
    dicasDeModelo: ["experiência", "satisfação", "como foi"],
  },
  {
    id: "personalizada",
    titulo: "Escrever do meu jeito",
    descricao: "Você escolhe o texto.",
    rascunho: "",
    dicasDeModelo: [],
  },
];

export function rascunhoDoObjetivo(id: ObjetivoDaCampanha): string {
  return CARDS_DE_OBJETIVO.find((c) => c.id === id)?.rascunho ?? "";
}

export function modeloCombinaComObjetivo(titulo: string, id: ObjetivoDaCampanha): boolean {
  const dicas = CARDS_DE_OBJETIVO.find((c) => c.id === id)?.dicasDeModelo ?? [];
  if (dicas.length === 0) return true;
  const t = titulo.toLowerCase();
  return dicas.some((d) => t.includes(d.toLowerCase()));
}

export function rotuloDoObjetivo(id: string | null | undefined): string {
  return CARDS_DE_OBJETIVO.find((c) => c.id === id)?.titulo ?? "Escrever do meu jeito";
}

import { describe, expect, it } from "vitest";

import { briefDeConcorrente, rascunhoAPartirDoMaterial } from "./brief";
import {
  comentariosDoCorpo,
  contarPorMidia,
  cursorDaProximaPagina,
  indicadoresDoCorpo,
  motivoDaFalha,
  perfilDoCorpo,
  ordenarPorResposta,
  postsDoCorpo,
} from "./leitura";

describe("leitura da conta", () => {
  it("ordena por comentário, e curtida desempata", () => {
    const posts = ordenarPorResposta([
      {
        id: "a",
        legenda: "a",
        tipo: "IMAGE",
        quando: null,
        link: null,
        imagem: null,
        curtidas: 100,
        comentarios: 1,
      },
      {
        id: "b",
        legenda: "b",
        tipo: "IMAGE",
        quando: null,
        link: null,
        imagem: null,
        curtidas: 2,
        comentarios: 9,
      },
    ]);
    expect(posts.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("a imagem vem do post, vídeo usa a miniatura, e a ordem da Meta fica", () => {
    const posts = postsDoCorpo({
      data: [
        { id: "1", media_type: "IMAGE", media_url: "https://cdn.exemplo/a.jpg", caption: "a", like_count: 1, comments_count: 9 },
        { id: "2", media_type: "VIDEO", thumbnail_url: "https://cdn.exemplo/b.jpg", media_url: "https://cdn.exemplo/b.mp4", caption: "b" },
        { id: "3", media_url: "http://inseguro/x.jpg" },
      ],
    });
    expect(posts.map((p) => p.id)).toEqual(["1", "2", "3"]);
    expect(posts[0]?.imagem).toBe("https://cdn.exemplo/a.jpg");
    expect(posts[1]?.imagem).toBe("https://cdn.exemplo/b.jpg");
    expect(posts[2]?.imagem).toBeNull();
  });

  it("só há próxima página quando a Meta manda o cursor e o next", () => {
    expect(cursorDaProximaPagina({})).toBeNull();
    expect(cursorDaProximaPagina({ paging: { cursors: { after: "abc" } } })).toBeNull();
    expect(cursorDaProximaPagina({ paging: { cursors: { after: "abc" }, next: "https://graph.instagram.com/mais" } })).toBe(
      "abc",
    );
  });

  it("alcance e salvos saem do nome da métrica, e o que falta fica vazio", () => {
    expect(
      indicadoresDoCorpo({
        data: [
          { name: "reach", total_value: { value: 40 } },
          { name: "saved", values: [{ value: 3 }] },
        ],
      }),
    ).toEqual({ alcance: 40, salvos: 3 });
    expect(perfilDoCorpo({ username: "moope", followers_count: 12, media_count: 4 })).toEqual({
      nome: "moope",
      seguidores: 12,
      totalPosts: 4,
    });
  });

  it("comentário sem texto ainda entra, e sem id não", () => {
    expect(comentariosDoCorpo({ data: [{ id: "c1", username: "ana", text: "quero" }] })).toEqual([
      { id: "c1", autor: "ana", texto: "quero", quando: null, curtidas: 0 },
    ]);
    expect(comentariosDoCorpo({ data: [{ text: "sem id" }] })).toEqual([]);
  });

  it("corpo sem lista não inventa post", () => {
    expect(postsDoCorpo({})).toEqual([]);
    expect(postsDoCorpo({ data: [{ caption: "sem id" }] })).toEqual([]);
  });

  it("permissão recusada não vira falha de rede", () => {
    expect(motivoDaFalha(403, "(#10) permission denied")).toBe("sem_permissao");
    expect(motivoDaFalha(500, "timeout")).toBe("rede");
  });

  it("sessão vencida da Meta pede autorização de novo, não uma falha genérica", () => {
    expect(
      motivoDaFalha(
        400,
        "Error validating access token: Session has expired on Saturday, 14-Nov-26 12:54:38 PST.",
        190,
      ),
    ).toBe("token_expirado");
    expect(motivoDaFalha(401, "Session has expired")).toBe("token_expirado");
  });
});

describe("brief de concorrente", () => {
  it("não promete alcance e aponta o post que respondeu", () => {
    const brief = briefDeConcorrente({
      nossos: [{ legenda: "Aula experimental", comentarios: 4, curtidas: 10 }],
      colado: "Eles oferecem a primeira aula grátis.",
    });
    expect(brief.texto).toContain("não é o alcance");
    expect(brief.texto).toContain("Aula experimental");
    expect(brief.texto).toContain("primeira aula grátis");
    expect(brief.texto).not.toMatch(/alcance de \d/);
  });

  it("o rascunho parte do material e do post que respondeu", () => {
    const texto = rascunhoAPartirDoMaterial({
      material: "Aula experimental às quartas.",
      nosso: { legenda: "Primeira aula", comentarios: 3 },
    });
    expect(texto).toContain("Aula experimental");
    expect(texto).toContain("Primeira aula");
    expect(texto).toContain("Nada disto é publicado");
  });
});

describe("conversas nascidas de comentário", () => {
  it("conta pelo post e ignora linha sem mídia", () => {
    expect(
      contarPorMidia([
        { metadata: { media_id: "p1", entrada: "comentario" } },
        { metadata: { media_id: "p1" } },
        { metadata: { entrada: "comentario" } },
        { metadata: null },
      ]),
    ).toEqual({ p1: 2 });
  });
});

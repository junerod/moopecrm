/**
 * PDF fechado da proposta. O texto é o que a equipe ajustou.
 * O Word preenchido fica ao lado; este arquivo é a cópia que não se edita.
 */
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface LinhaDoPdf {
  nome: string;
  quantidade: number;
  frase: string;
}

function latino(texto: string): string {
  return texto.replace(/[^\n\r\t\u0020-\u00ff]/g, "");
}

function quebrar(texto: string, largura: number): string[] {
  const saida: string[] = [];
  for (const bloco of latino(texto).split(/\n/)) {
    const palavras = bloco.split(/\s+/).filter(Boolean);
    if (palavras.length === 0) {
      saida.push("");
      continue;
    }
    let linha = "";
    for (const palavra of palavras) {
      const candidata = linha ? `${linha} ${palavra}` : palavra;
      if (candidata.length > largura && linha) {
        saida.push(linha);
        linha = palavra;
      } else {
        linha = candidata;
      }
    }
    if (linha) saida.push(linha);
  }
  return saida;
}

export async function pdfFechado(input: {
  titulo: string;
  corpo: string;
  linhas?: LinhaDoPdf[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  const fonteNegrito = await doc.embedFont(StandardFonts.HelveticaBold);
  const tinta = rgb(0.04, 0.12, 0.23);
  const margem = 48;
  let pagina = doc.addPage([595.28, 841.89]);
  let y = 800;

  function novaSePrecisar(altura: number) {
    if (y - altura < 48) {
      pagina = doc.addPage([595.28, 841.89]);
      y = 800;
    }
  }

  function escrever(texto: string, tamanho: number, negrito = false) {
    for (const linha of quebrar(texto, tamanho > 14 ? 42 : 85)) {
      novaSePrecisar(tamanho + 6);
      pagina.drawText(linha, {
        x: margem,
        y,
        size: tamanho,
        font: negrito ? fonteNegrito : fonte,
        color: tinta,
      });
      y -= tamanho + 5;
    }
  }

  escrever(input.titulo.trim() || "Proposta", 16, true);
  y -= 6;
  escrever(input.corpo.trim() || "Sem texto.", 11);
  if (input.linhas && input.linhas.length > 0) {
    y -= 8;
    escrever("Itens", 13, true);
    for (const linha of input.linhas) {
      escrever(`${linha.quantidade} × ${linha.nome}`, 11, true);
      escrever(linha.frase, 10);
      y -= 4;
    }
  }
  return doc.save();
}

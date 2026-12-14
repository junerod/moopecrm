/**
 * Foto do catálogo. O arquivo fica no bucket privado.
 * O caminho é o da empresa + o do item — nunca um nome que o cliente escolheu.
 */

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47];

export const BUCKET_DO_CATALOGO = "catalogo-midia";
export const TETO_DA_FOTO = 1_572_864;

export type FotoAceita = { ext: "jpg" | "png" | "webp"; mime: string };

export function farejarFoto(bytes: Uint8Array): FotoAceita | null {
  if (bytes.length < 12 || bytes.length > TETO_DA_FOTO) return null;
  if (JPEG.every((b, i) => bytes[i] === b)) return { ext: "jpg", mime: "image/jpeg" };
  if (PNG.every((b, i) => bytes[i] === b)) return { ext: "png", mime: "image/png" };
  const riff = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF";
  const webp = String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (riff && webp) return { ext: "webp", mime: "image/webp" };
  return null;
}

export function caminhoDaFoto(organizationId: string, itemId: string, ext: FotoAceita["ext"]): string {
  return `${organizationId}/${itemId}.${ext}`;
}

/**
 * Consulta de CEP. Sugere rua, bairro, cidade e UF.
 * Número e complemento ficam com a pessoa. Falha de rede devolve vazio, não derruba a ficha.
 */
import { cepCompleto, lerSugestaoDeCep, soDigitosCep, type SugestaoDeCep } from "./ficha";

export async function consultarCep(bruto: string): Promise<SugestaoDeCep | null> {
  const cep = soDigitosCep(bruto);
  if (!cepCompleto(cep)) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    return lerSugestaoDeCep(await res.json(), cep);
  } catch {
    return null;
  }
}

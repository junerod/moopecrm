import { marcaDaSaida } from "@/lib/branding/saida";
import { sendEmail } from "@/lib/email/resend";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Link que o navegador abre no CRM, com o token no próprio endereço.
 * Não passa pelo GoTrue em 127.0.0.1: o clique no Gmail tem de chegar
 * no domínio público, senão a conta fica eternamente em "confirme o e-mail".
 */
export function urlPublicaDoToken(
  appUrl: string,
  tokenHash: string,
  tipo: "signup" | "magiclink" | "recovery",
): string {
  const base = appUrl.replace(/\/$/, "");
  const q = new URLSearchParams({ token_hash: tokenHash, type: tipo });
  return `${base}/auth/confirm?${q.toString()}`;
}

export async function enviarLinkDeAcesso(
  email: string,
  tipo: "signup" | "recovery",
): Promise<boolean> {
  const alvo = email.trim().toLowerCase();
  if (!alvo) return false;
  const admin = createAdminClient();
  let confirmado = false;
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return false;
    const achado = data.users.find((u) => u.email?.trim().toLowerCase() === alvo);
    if (achado) {
      confirmado = Boolean(achado.email_confirmed_at);
      break;
    }
    if (data.users.length < 200) break;
  }
  if (tipo === "signup" && confirmado) return false;

  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const tipoDoLink = tipo === "recovery" ? "recovery" : "magiclink";
  const { data, error } = await admin.auth.admin.generateLink({
    type: tipoDoLink,
    email: alvo,
    options: { redirectTo: `${appUrl}/auth/confirm?type=${tipoDoLink}` },
  });
  const hash = data?.properties?.hashed_token;
  if (error || !hash) return false;
  const link = urlPublicaDoToken(appUrl, hash, tipoDoLink);
  if (/127\.0\.0\.1|localhost/i.test(link)) return false;

  const marca = await marcaDaSaida(null);
  const confirmar = tipo === "signup";
  const assunto = confirmar
    ? `Confirme seu e-mail — ${marca.nome}`
    : `Redefinir senha — ${marca.nome}`;
  const frase = confirmar
    ? "Confirme seu e-mail para ativar a conta."
    : "Defina uma senha nova para entrar.";
  const envio = await sendEmail({
    to: alvo,
    subject: assunto,
    fromName: marca.nome,
    text: `${frase}\n\n${link}\n`,
    html: `<p>${frase}</p><p><a href="${link}">Continuar</a></p>`,
  });
  return envio.ok;
}

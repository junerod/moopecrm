import type { Metadata } from "next";

import { SuiteComercial } from "@/components/comercial/SuiteComercial";
import { EMAIL_FLUXO_COMERCIAL, LINHA_COMERCIAL_MOOPE } from "@/lib/assessor/config";
import { marcaDaSaida } from "@/lib/branding/saida";

export const metadata: Metadata = {
  title: "Conheça",
  description:
    "CRM no WhatsApp e no Instagram: caixa, funil, bot, assistente e Meu Assessor. API da Meta e QR, cada um no seu lugar. Modelos prontos para comercial, clínica, escritório, locação e software.",
};

export default async function ComercialPage() {
  const marca = await marcaDaSaida(null);
  const whatsapp = `https://wa.me/55${LINHA_COMERCIAL_MOOPE.sufixo}?text=${encodeURIComponent(
    `Olá, quero ver o ${marca.nome} para a operação no WhatsApp.`,
  )}`;

  return (
    <SuiteComercial
      marca={marca}
      whatsapp={whatsapp}
      email={EMAIL_FLUXO_COMERCIAL}
      telefone={LINHA_COMERCIAL_MOOPE.display}
    />
  );
}

import { redirect } from "next/navigation";

import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";

export default function ManualAntigoDoEscritorio() {
  redirect(CAMINHO_DO_ESCRITORIO);
}

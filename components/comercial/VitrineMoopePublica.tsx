import {
  Car,
  Gauge,
  LogIn,
  MessageCircle,
  Radio,
  Send,
  ShieldOff,
  Sparkles,
  Webhook,
  type LucideIcon,
} from "lucide-react";

import {
  FORMATOS_COM_A_MOOPE,
  GANCHOS_DA_VITRINE,
  O_QUE_NAO_FAZ,
  VITRINE_MOOPE,
} from "@/lib/moope/guia-integracao";

const ICONE_DO_FORMATO: Record<string, LucideIcon> = {
  leitura: Car,
  "eventos-entrada": Webhook,
  "eventos-saida": Radio,
  disparo: Send,
  canal: Gauge,
  abrir: LogIn,
};

const COR_DO_FORMATO: Record<string, string> = {
  leitura: "border-emerald-300 bg-emerald-50 text-emerald-950",
  "eventos-entrada": "border-sky-300 bg-sky-50 text-sky-950",
  "eventos-saida": "border-violet-300 bg-violet-50 text-violet-950",
  disparo: "border-orange-300 bg-orange-50 text-orange-950",
  canal: "border-amber-300 bg-amber-50 text-amber-950",
  abrir: "border-teal-300 bg-teal-50 text-teal-950",
};

const ICONE_DO_GANCHO: Record<string, LucideIcon> = {
  menu: MessageCircle,
  livre: Sparkles,
  chute: ShieldOff,
};

export function VitrineMoopePublica() {
  return (
    <section
      className="border-y border-emerald-200 bg-gradient-to-br from-emerald-50 via-sky-50 to-violet-50"
      data-testid="vitrine-comercial"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-800">
          {VITRINE_MOOPE.kicker}
        </p>
        <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          {VITRINE_MOOPE.titulo}
        </h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-700">{VITRINE_MOOPE.subtitulo}</p>

        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {GANCHOS_DA_VITRINE.map((gancho) => {
            const Icone = ICONE_DO_GANCHO[gancho.id] ?? Sparkles;
            return (
              <li key={gancho.id} className="rounded-3xl border border-white/80 bg-white p-6 shadow-sm">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                  <Icone className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold tracking-tight">{gancho.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{gancho.texto}</p>
              </li>
            );
          })}
        </ul>

        <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FORMATOS_COM_A_MOOPE.map((formato) => {
            const Icone = ICONE_DO_FORMATO[formato.id] ?? Car;
            const cor = COR_DO_FORMATO[formato.id] ?? COR_DO_FORMATO.leitura;
            return (
              <li key={formato.id} className={`rounded-3xl border p-6 ${cor}`} data-testid={`comercial-${formato.id}`}>
                <div className="flex items-center gap-2">
                  <Icone className="size-5 shrink-0" aria-hidden="true" />
                  <h3 className="text-base font-bold">{formato.titulo}</h3>
                </div>
                <p className="mt-3 text-sm font-medium leading-relaxed">{formato.gancho}</p>
                <p className="mt-2 text-sm leading-relaxed opacity-80">{formato.como}</p>
                <p className="mt-3 text-xs font-medium leading-relaxed opacity-70">{formato.limite}</p>
              </li>
            );
          })}
        </ul>

        <div className="mt-8 rounded-3xl border border-rose-300 bg-rose-50 p-6 text-rose-950" data-testid="comercial-nao-faz">
          <div className="flex items-center gap-2">
            <ShieldOff className="size-5" aria-hidden="true" />
            <h3 className="text-base font-bold">O que esta ligação não faz</h3>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {O_QUE_NAO_FAZ.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

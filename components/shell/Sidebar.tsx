"use client";
import Link from "next/link";
import { useT } from "@/hooks/i18n/useT";
import { usePathname, useSearchParams } from "next/navigation";
import { capituloSugerido, hrefComAjuda, PARAM_AJUDA } from "@/lib/manual/porta";
import { useTransition } from "react";
import { AppIcon } from "@/components/ds/AppIcon";
import { tomDaNav } from "@/lib/design-system/tones";
import { Car, CaretDoubleLeft, CaretDoubleRight, Gear, Question, Robot, ShieldCheck, Storefront } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { toggleSidebar } from "@/app/actions/shell/toggleSidebar";
import { useMeuAcesso } from "@/hooks/team/useMeuAcesso";
import { useMinhasConcessoes } from "@/hooks/team/useMinhasConcessoes";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { ConnectionHealthDot } from "@/components/connections/ConnectionHealthDot";
import { VersionFooter } from "@/components/shell/VersionFooter";
import { useMarcaDaInstalacao } from "@/lib/branding/contexto";
import { PORTA_DA_PLATAFORMA } from "@/lib/navigation/porta-da-plataforma";
import { useModulos } from "@/hooks/modulos/useModulos";
import {
  canSee,
  GRUPO_NO_RODAPE,
  NAV_DESTINATIONS,
  NAV_GROUPS,
  sidebarGroups,
} from "@/lib/navigation/registry";

interface SidebarContentProps {
  collapsed: boolean;
  showCollapseControl?: boolean;
  onNavigate?: () => void;
}

/**
 * Nav navy canônica (`--nav-bg`). A rampa Sage/marca continua pintando
 * botões e anéis; a casca usa navy + azul ativo + barra cyan, como a
 * referência visual. Residual white-label: `--nav-bg` ainda não sai do
 * `cssDaMarca` — documentado no design system.
 */
function classeDoItemDaTrilha(ativo: boolean): string {
  return cn(
    "relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors duration-150",
    ativo
      ? "bg-[var(--nav-active)] font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--nav-indicator)]"
      : "text-white/75 hover:bg-white/10 hover:text-white",
  );
}

/**
 * Navegação principal, agrupada por objetivo.
 *
 * Não decide nada: `sidebarGroups()` (lib/navigation/registry.ts) resolve quais
 * grupos e destinos este papel vê, e este componente desenha. Antes, a lista de
 * itens e sete `usePermission()` viviam aqui — e divergiam do hub de
 * Configurações e das abas de IA, que mantinham suas próprias listas.
 */
export function SidebarContent({
  collapsed,
  showCollapseControl = true,
  onNavigate,
}: SidebarContentProps) {
  // A barra lateral aparece em TODA tela — traduzi-la aqui é o que faz a
  // escolha de idioma virar algo visível no primeiro clique.
  const t = useT();
  const pathname = usePathname();
  const search = useSearchParams();
  const ajudaAberta = search.get(PARAM_AJUDA) !== null || pathname.startsWith("/app/manual");
  const [isPending, startTransition] = useTransition();
  const { user, activeOrg } = useAuth();
  const concessoes = useMinhasConcessoes();
  const capacidades = concessoes.data?.data.capabilities;
  const acesso = useMeuAcesso();
  const modulos = useModulos();
  const todos = sidebarGroups(
    user.is_platform_admin,
    activeOrg?.role ?? null,
    {
      catalogo: modulos.data?.data.catalogo === true,
      diagnostico: modulos.data ? modulos.data.data.diagnostico === true : true,
    },
    capacidades,
    acesso.data?.data ?? null,
  );
  // Configurações sai da área que rola e vai para o rodapé fixo: medido em
  // 1280x768, ele caía fora da dobra mesmo em telas de 1080px.
  const grupos = todos.filter((g) => g.group.id !== GRUPO_NO_RODAPE);
  const rodape = NAV_GROUPS.find((g) => g.id === GRUPO_NO_RODAPE)?.hub;
  const meuNegocio = NAV_DESTINATIONS.find((d) => d.href === "/app/settings/business");
  const modelosProntos = NAV_DESTINATIONS.find((d) => d.href === "/app/modelos-prontos");
  const ajuda = NAV_DESTINATIONS.find((d) => d.href === "/app/manual");
  const mostraMeuNegocio = Boolean(
    meuNegocio && canSee(meuNegocio, user.is_platform_admin, activeOrg?.role ?? null),
  );
  const mostraModelosProntos = Boolean(
    modelosProntos && canSee(modelosProntos, user.is_platform_admin, activeOrg?.role ?? null),
  );
  const mostraAjuda = Boolean(
    ajuda && canSee(ajuda, user.is_platform_admin, activeOrg?.role ?? null),
  );

  const brand = useMarcaDaInstalacao();
  /**
   * O CONSUMIDOR do nome por organização.
   *
   * Sem ele, `settings.branding.app_name` seria campo decorativo: medido, o nome
   * da org não aparece em lugar nenhum da casca para o cliente típico de um
   * revendedor — o único leitor é o `TenantSwitcher`, e ele devolve `null` com
   * uma organização só.
   *
   * A marca da INSTALAÇÃO continua embaixo: a organização que não definiu nome
   * vê exatamente o que via antes. O que mudou é POR ONDE ela chega — era
   * `branding()`, que no navegador lê `window.__PUBLIC_ENV__` e no servidor lê
   * `process.env`, e essas duas fontes passaram a divergir quando o layout raiz
   * começou a injetar a marca do BANCO. Divergência entre SSR e cliente aqui não
   * é detalhe: com logo no banco e `APP_LOGO_URL` vazio, o servidor desenhava o
   * `<span>` de baixo e o cliente desenhava o `<img>` — React #418 em toda tela.
   * Hoje a marca vem por PROP do servidor (`useMarcaDaInstalacao`), pela mesma
   * rota de `activeOrg`, e os dois lados leem o mesmo objeto por construção.
   */
  const nome = activeOrg?.marca?.nome ?? brand.name;
  /**
   * O mesmo desenho para o LOGO — e é este par de linhas que fecha o caminho do
   * `logo_url` gravado até a tela.
   *
   * `||` e não `??`: vazio é AUSÊNCIA de logo, não "logo em branco". É a regra
   * que `resolveBranding` e `primeiroDefinido` já aplicam nas camadas de baixo, e
   * com `??` um `""` vindo de cima apagaria o logo do revendedor em vez de
   * descer para ele — que é o contrário do que a precedência por campo promete.
   */
  const logo = activeOrg?.marca?.logoUrl || brand.logoUrl;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-white/10 px-4",
          collapsed ? "justify-center" : "justify-start",
        )}
      >
        {logo && !collapsed ? (
          // <img> em vez de next/image de propósito: a URL vem de quem hospeda
          // (banco ou .env), e next/image exige allowlist de domínios fechada em
          // build — a imagem pré-buildada rejeitaria o domínio do self-hoster.
          // Altura fixa e largura livre porque a arte enviada tem proporção
          // desconhecida; forçar as duas distorceria o logo de quem configurou.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt={nome}
            className="h-9 w-auto max-w-[12rem] object-contain"
          />
        ) : (
          <span className={cn("font-semibold tracking-tight text-white", collapsed && "sr-only")}>
            {nome}
          </span>
        )}
        {collapsed && (
          <span aria-hidden className="text-lg font-bold text-accent">
            {/* Spread e não `[0]`: nome começando com emoji ou acento composto
                quebraria no meio do code point. Mesma regra de `resolveBranding`
                — a inicial precisa acompanhar o nome que a barra mostra, senão
                recolher o menu troca a marca. */}
            {[...nome][0]?.toUpperCase() ?? brand.initial}
          </span>
        )}
      </div>
      {/* prefetch desligado: cada item visível pedia a página inteira antes do
          clique, e o clique esperava essa fila num processo só. */}
      <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2" aria-label="Navegação principal">
        {grupos.map(({ group, items }) => {
          const tituloId = `nav-grupo-${group.id}`;
          return (
            <div key={group.id} className="space-y-1">
              {/* Colapsado, o sidebar tem 64px: seis rótulos ali seriam ilegíveis.
                  Vira um filete separador, que preserva o agrupamento sem texto. */}
              {collapsed ? (
                <div aria-hidden className="mx-2 border-t border-white/10 first:hidden" />
              ) : (
                <h2
                  id={tituloId}
                  className="px-3 text-[10px] font-medium uppercase tracking-wider text-white/70"
                >
                  {t(group.label)}
                </h2>
              )}
              <ul aria-labelledby={collapsed ? undefined : tituloId} aria-label={collapsed ? t(group.label) : undefined} className="space-y-1">
                {items.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link prefetch={false}
                        href={item.href}
                        title={collapsed ? t(item.label) : undefined}
                        aria-current={isActive ? "page" : undefined}
                        onClick={onNavigate}
                        className={cn(classeDoItemDaTrilha(isActive), collapsed && "justify-center px-2")}
                      >
                        {isActive ? (
                          <Icon size={18} weight="fill" aria-hidden />
                        ) : (
                          <AppIcon icon={Icon} tone={tomDaNav(item.href)} surface="nav" />
                        )}
                        {!collapsed && <span className="truncate">{t(item.label)}</span>}
                        {item.healthDot && (
                          <ConnectionHealthDot
                            className={cn(collapsed ? "absolute right-1.5 top-1.5" : "ml-auto")}
                          />
                        )}
                      </Link>
                    </li>
                  );
                })}
                {group.hub && (
                  <li>
                    <Link prefetch={false}
                      href={group.hub.href}
                      title={collapsed ? t(group.hub.label) : undefined}
                      aria-current={pathname === group.hub.href ? "page" : undefined}
                      onClick={onNavigate}
                      className={cn(
                        classeDoItemDaTrilha(pathname === group.hub.href),
                        collapsed && "justify-center px-2",
                      )}
                    >
                      {pathname === group.hub.href ? (
                        <Robot size={18} weight="fill" aria-hidden />
                      ) : (
                        <AppIcon icon={Robot} tone={tomDaNav(group.hub.href)} surface="nav" />
                      )}
                      {!collapsed && <span className="truncate">{t(group.hub.label)}</span>}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-2">
        {mostraMeuNegocio && meuNegocio ? (
          <Link prefetch={false}
            href={meuNegocio.href}
            title={collapsed ? t(meuNegocio.label) : undefined}
            aria-current={pathname.startsWith(meuNegocio.href) ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "mb-1",
              classeDoItemDaTrilha(pathname.startsWith(meuNegocio.href)),
              collapsed && "justify-center px-2",
            )}
          >
            {pathname.startsWith(meuNegocio.href) ? (
              <Storefront size={18} aria-hidden />
            ) : (
              <AppIcon icon={Storefront} tone={tomDaNav(meuNegocio.href)} surface="nav" />
            )}
            {!collapsed && <span className="truncate">{t(meuNegocio.label)}</span>}
          </Link>
        ) : null}
        {mostraModelosProntos && modelosProntos ? (
          <Link prefetch={false}
            href={modelosProntos.href}
            title={collapsed ? t(modelosProntos.label) : undefined}
            aria-current={pathname.startsWith(modelosProntos.href) ? "page" : undefined}
            onClick={onNavigate}
            data-testid="nav-modelos-prontos"
            className={cn(
              "mb-1",
              classeDoItemDaTrilha(pathname.startsWith(modelosProntos.href)),
              collapsed && "justify-center px-2",
            )}
          >
            {pathname.startsWith(modelosProntos.href) ? (
              <Car size={18} aria-hidden />
            ) : (
              <AppIcon icon={Car} tone={tomDaNav(modelosProntos.href)} surface="nav" />
            )}
            {!collapsed && <span className="truncate">{t(modelosProntos.label)}</span>}
          </Link>
        ) : null}
        {rodape && (
          <Link prefetch={false}
            href={rodape.href}
            title={collapsed ? t(rodape.label) : undefined}
            aria-current={
              pathname === rodape.href ||
              (pathname.startsWith(`${rodape.href}/`) && !pathname.startsWith("/app/settings/business"))
                ? "page"
                : undefined
            }
            onClick={onNavigate}
            className={cn(
              "mb-1",
              classeDoItemDaTrilha(
                pathname === rodape.href ||
                  (pathname.startsWith(`${rodape.href}/`) &&
                    !pathname.startsWith("/app/settings/business")),
              ),
              collapsed && "justify-center px-2",
            )}
          >
            {pathname === rodape.href ||
            (pathname.startsWith(`${rodape.href}/`) &&
              !pathname.startsWith("/app/settings/business")) ? (
              <Gear size={18} aria-hidden />
            ) : (
              <AppIcon icon={Gear} tone={tomDaNav(rodape.href)} surface="nav" />
            )}
            {!collapsed && <span className="truncate">{rodape.label}</span>}
          </Link>
        )}
        {mostraAjuda && ajuda ? (
          <Link prefetch={false}
            href={
              pathname.startsWith("/app/manual")
                ? "/app/manual"
                : hrefComAjuda(pathname, search.toString(), capituloSugerido(pathname))
            }
            scroll={false}
            title={collapsed ? t("Ajuda") : undefined}
            aria-current={ajudaAberta ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "mb-1",
              classeDoItemDaTrilha(ajudaAberta),
              collapsed && "justify-center px-2",
            )}
          >
            {ajudaAberta ? (
              <Question size={18} aria-hidden />
            ) : (
              <AppIcon icon={Question} tone={tomDaNav(ajuda.href)} surface="nav" />
            )}
            {!collapsed && <span className="truncate">Ajuda</span>}
          </Link>
        ) : null}
        {user.is_platform_admin && (
          <Link prefetch={false}
            href={PORTA_DA_PLATAFORMA.href}
            title={collapsed ? t(PORTA_DA_PLATAFORMA.label) : undefined}
            aria-current={pathname.startsWith(PORTA_DA_PLATAFORMA.href) ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "mb-1",
              classeDoItemDaTrilha(pathname.startsWith(PORTA_DA_PLATAFORMA.href)),
              collapsed && "justify-center px-2",
            )}
          >
            {pathname.startsWith(PORTA_DA_PLATAFORMA.href) ? (
              <ShieldCheck size={18} aria-hidden />
            ) : (
              <AppIcon icon={ShieldCheck} tone="indigo" surface="nav" />
            )}
            {!collapsed && <span className="truncate">{t(PORTA_DA_PLATAFORMA.label)}</span>}
          </Link>
        )}
        {!collapsed && activeOrg?.name && activeOrg.name !== nome ? (
          <p className="truncate px-3 py-1 text-[11px] text-white/50" title={activeOrg.name}>
            {activeOrg.name}
          </p>
        ) : null}
        <VersionFooter collapsed={collapsed} onNavigate={onNavigate} />
        {showCollapseControl && (
          <button
            type="button"
            onClick={() => startTransition(() => toggleSidebar(collapsed))}
            disabled={isPending}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-white/60 hover:bg-white/10 hover:text-white",
              collapsed && "justify-center px-2",
            )}
            aria-label={collapsed ? "Expandir sidebar" : "Recolher sidebar"}
          >
            {collapsed ? <CaretDoubleRight size={14} aria-hidden /> : <CaretDoubleLeft size={14} aria-hidden />}
            {!collapsed && <span>Recolher</span>}
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  return (
    <aside
      className={cn(
        // ⚠️ `sticky`, e NUNCA `fixed`.
        //
        // Com `fixed` a barra sai do fluxo: ela não ocupa lugar nenhum na linha,
        // e quem afastava o conteúdo era um `md:ml-16`/`md:ml-60` do lado de lá.
        // Duas medidas para a mesma coisa, em componentes diferentes — e no dia
        // em que discordassem (largura de 60 com margem de 16), a barra passava
        // POR CIMA da lista de conversas, escondendo o começo de cada linha.
        //
        // Foi assim que apareceu numa instalação real: a barra expandida, com as
        // etiquetas legíveis, e a lista atrás dela cortada. Um F5 "consertava",
        // que é a assinatura de servidor e navegador terem pintado estados
        // diferentes — e `AppShell` e `Sidebar` são ambos `"use client"`.
        //
        // A casca (`AppShell`) cabe na tela e não rola. A barra ocupa essa
        // altura (`h-full`) e fica parada; quem rola é só o `<main>`. `sticky`
        // sozinho não bastava: com `overflow-x: hidden` em html/body, o
        // documento rolava e a barra subia junto.
        //
        // `shrink-0` porque item de flex encolhe por padrão, e uma barra de 60
        // espremida para caber é o mesmo defeito por outro caminho.
        "sticky top-0 z-30 flex h-full shrink-0 flex-col border-r border-white/10 bg-[var(--nav-bg)] transition-[width] duration-200",
        collapsed ? "w-16" : "w-56",
      )}
    >
      <SidebarContent collapsed={collapsed} />
    </aside>
  );
}

# Pack Locadora — diagnóstico do teste manual (commit 1756faf8)

Data: 2026-09-14 (re-medição). Somente leitura. Nenhum pack criado, nenhum SQL de instalação, nenhum WhatsApp, nenhum Bridge Gestão.

O arquivo já existia de uma medição anterior no mesmo dia. Esta passagem **refez** HEAD, ancestor, processo, strings e SELECT no banco. O estado **não mudou**.

## 1. HEAD git atual

```
cce1f7aed7cc618da07d280c3dbcdc0ecac3ce9a
cce1f7ae feat(crm): show rental pack details and allow deactivate
2026-09-13 22:39:28 -0300
HEAD -> main, origin/main
```

O HEAD **não** é o `1756faf8`. É o commit imediatamente seguinte.

## 2. O commit 1756faf8 está no HEAD?

**SIM.** `git merge-base --is-ancestor 1756faf8 HEAD` → exit 0.

```
1756faf8dca8073182995cb14cd2f484be554839
1756faf8 fix(crm): make rental business pack discoverable
2026-09-13 17:39:34 -0300
```

Depois dele, só `cce1f7ae` (detalhe do pack + desativar). Não remove o CTA de descoberta.

## 3. Qual porta / processo está servindo a aplicação aberta

Terminal do workspace: `npm run dev` (cwd `/Users/junerod/DeskcommCRM`).

```
37938 npm run dev
37956 next dev -p 3666
 5358 next-server (v16.3.1) — LISTEN *:3666
```

Heartbeat recente neste processo: `PATCH /api/v1/attendants/availability/82d4c87f-81e7-43b6-9405-af92dd051273`. Esta é a instância do teste manual.

Outras instâncias do mesmo repo, **não** usar para este teste:

| Porta | Como sobe | Observação |
|---|---|---|
| 3666 | `next dev` | Instância do teste. Lê o código atual (Turbopack). |
| 3002 | `next start --port 3002` (`.env.e2e`) | Build congelado. |
| 3026 | `next start --port 3026` (`.env.e2e`) | Build congelado. |

`.next/BUILD_ID` no disco: **2026-09-13 17:37:15** — dois minutos **antes** do `1756faf8` (17:39:34). Quem abrir `:3002` ou `:3026` pode ver o CRM **sem** o commit de descoberta.

URL base correta: `http://localhost:3666`

Banco lido: Postgres do projeto Supabase `deskcomm-crm` (`supabase_db_deskcomm-crm`, host `54322`). API Kong em `54321`. SELECT only.

## 4. `/app/settings/business` contém as strings no código renderizado?

**SIM.** A page (`app/app/settings/business/page.tsx`) renderiza `<ModeloDoNegocio />` no topo. Em `components/negocio/ModeloDoNegocio.tsx`, estado **sem pack**:

- linha 78: `"Modelo do seu negócio"`
- linha 96: `"Ativar Pack Locadora"` (`data-testid="ativar-pack-locadora"`, `href="/app/modelos-prontos"`)

As duas strings já existiam no `1756faf8`. A page não escreve as frases; quem as desenha é o componente. Sem pack + papel admin → o bloco aparece.

`/app/ai/agents` **não** contém `"Ativar Pack Locadora"`. Só o botão **Modelos prontos** (`data-testid="ir-modelos-prontos"`). Sem pack, a landing lista o agente que já existe.

## 5. A organização atual tem `organizations.settings.business_pack`?

**NÃO.** SELECT em `user_organizations` + `organizations` para o usuário do heartbeat:

| Campo | Valor |
|---|---|
| user | `82d4c87f-81e7-43b6-9405-af92dd051273` |
| org | `8f4b9d4d-e9a2-49ff-8e48-b5001b3fae88` |
| nome | Rodrigues Advogados |
| role | admin |
| `settings.business_pack` | **ausente** (`tem_business_pack = f`) |
| `settings.perfil_do_negocio` | `{ id: "comercial", version: "1.0", aplicado_em: "2026-09-11T22:43:36.873Z" }` |

Nenhuma organização deste banco local tem a chave `business_pack`.

Agente da org:

| nome | default | ativo | pack_specialty_key |
|---|---|---|---|
| Assistente da empresa | sim | não (`is_active=f`) | null (`config`) |

Por isso Assistentes IA mostra só esse card. Estado sem Pack, não rename quebrado.

## 6. O Pack está instalado, não instalado, ou a UI está desatualizada?

**Não instalado** nesta organização.

O código do HEAD (e do `1756faf8`) **tem** o CTA. A UI de Assistentes sem Pack é a esperada: um assistente genérico + atalho “Modelos prontos”.

Dois “modelos” diferentes na mesma área:

1. **Pack Locadora** — `settings.business_pack` — bloco “Modelo do seu negócio” / **Ativar Pack Locadora**.
2. **Ready Model** — `settings.perfil_do_negocio` = `comercial` — “Tipo de atendimento” / **Alterar modelo** → `/app/settings/perfil`. Isso **não** instala o Pack.

## 7. URL exata para ativar o Pack nesta organização existente

A instalação (`POST /api/v1/business-packs`) só dispara na loja:

**http://localhost:3666/app/modelos-prontos**

Botão na loja sem pack: **Ativar modelo** (`data-testid="usar-modelo-locadora"`). Exige admin (esta org é admin).

Caminho visual equivalente:

1. Sidebar → **Meu Negócio** → `http://localhost:3666/app/settings/business`
2. Card **Modelo do seu negócio** → **Ativar Pack Locadora** (leva à URL acima)
3. Ou sidebar, rodapé, item **Modelos prontos** (`data-testid="nav-modelos-prontos"`), ao lado de Meu Negócio

Não use `/app/ai/agents` para ativar. Não use `/app/settings/perfil` (Ready Model). Não recrie empresa. Não rode SQL.

## 8–12. O que esta sessão não fez

Não criou outro pack. Não alterou banco. Não instalou por SQL. Não mexeu em WhatsApp. Não fez Bridge Gestão.

## Conclusão

O commit está no código servido em `:3666`. O Pack **não** está no `settings` desta org. Quem olha só Assistentes IA vê “Assistente da empresa” e não o CTA de ativar — o CTA mora em Meu Negócio e a ação mora em Modelos prontos.

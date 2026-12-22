# MOOPE CRM — ESTUDO DE UX E OPERAÇÃO

**Atendimento + Contatos + Leads + Funis + Inbox**

Data: 2026-09-10  
Tipo: estudo de produto. **Nada foi implementado, corrigido, migrado, enviado ou publicado.**  
3B.3 / sessão WORKING / `:3666`: **não tocados.**

Fontes: `lib/navigation/registry.ts`, `components/inbox/*`, `components/kanban/*`, `components/contacts/*`, `lib/leads/nascimento-do-lead.ts`, `supabase/baseline.sql`, rotas `/api/v1/*`, funil COMERCIAL MOOPE já existente no isolado Frotas, e padrões públicos de HubSpot, Pipedrive, Intercom, Front, Close, Kommo, Attio.

---

## 1. Resumo executivo

O MOOPE já tem as **peças** de um CRM operacional de WhatsApp. O que falta não é “mais tela”. É um **cockpit**.

Hoje o atendente qualifica em um lugar, organiza o negócio em outro, vê risco num terceiro e marca o dia num quarto. A doutrina do sistema vivo (`docs/doctrine/sistema-vivo.md`) já diz que a demanda não pode morrer por falta de próximo passo — e o código já tem `demandas.proximo_passo`, `crm_leads`, `conversations.assigned_to_user_id` e até temperatura (`crm_lead_scores.ai_probability_band` = frio/morno/quente). **Quase nada disso é editável na conversa.**

A lateral da Inbox já é um embrião de painel: nome, telefone, tag, botão **Lead**, demandas, leads recentes, atividade. Mas:

- o botão Lead abre um **formulário de funil padrão**, não um seletor de funil/etapa/responsável/temperatura;
- a lista de leads **não é clicável** e não mostra etapa;
- não há como mover o card, marcar ganho/perdido ou definir temperatura sem ir ao Kanban;
- “Lembrar” na Inbox é **snooze da conversa** (1h/3h/24h), não “ligar amanhã às 10”;
- “próximo passo” existe na **demanda**, sem data, e some da UI depois de gravado (não se edita de novo ali).

A arquitetura **já permite** conversa antiga virar lead sem perder mensagens: contato 1:N leads, conversa pertence ao contato, histórico é `messages`. O que não existe é a **ação de um clique** “colocar esta conversa no funil X, etapa Y”.

**Veredito curto:** dá para amadurecer a UX comercial **reutilizando o modelo atual**. A mudança estrutural necessária é de **superfície e vocabulário**, não de tabelas novas. Campo de “tipo do contato” (Lead/Cliente/Ex-cliente) é a única lacuna de modelo que o código não tem hoje — e mesmo ela pode começar como tag canônica, sem migration, se quisermos P0 barato.

---

## 2. Como funciona hoje

Três eixos andam **em paralelo** e quase não se olham na UI:

| Eixo | Entidade | Onde o humano opera | O que pergunta |
|---|---|---|---|
| Canal | `conversations` + `messages` | Inbox | Quem falou, quem assume, o que responder |
| Negócio | `crm_leads` + `crm_stages` | Funis / quadro | Em que etapa está a venda |
| Trabalho aberto | `demandas` | Lateral da Inbox + Radar | O que ainda não acabou |

Mais um eixo de IA: `lead_state` (1 por contato, 7 estágios fixos do agente) ligado ao funil humano só por `crm_stages.agent_stage_hint`.

```
WhatsApp (WAHA)
    → contacts (upsert por telefone)
    → conversations (1 por contato × sessão)
    → messages
    → [ingest] garantirLeadDaConversa()  → 1 lead ABERTO no funil PADRÃO
    → [opcional] demandas + demanda_conversas
```

**O que o comercial vê como ilhas:**

1. **Inbox** — conversar, assumir, taguear, criar *mais um* lead no funil default.
2. **Contatos** — agenda da pessoa + importar histórico do aparelho + abrir fio.
3. **Funis** — lista de quadros; o trabalho de etapa/ganho/perda/reativar.
4. **Etapas do funil** — configuração (manager+), não operação diária.
5. **Radar** — esfriamento de *leads/demandas*, não da conversa.
6. **Agenda** — compromissos (`calendar_appointments`), sem porta na Inbox.
7. **Automações** — follow-up de IA se o cliente para de responder.

A frase que o produto já escreveu sobre o Kanban (`ConversaSlot`) é a doutrina certa: *o Inbox é o lugar onde se conversa; o quadro só precisa de um atalho*. O problema é o caminho inverso: **da conversa não se opera o quadro**.

---

## 3. Inventário tela por tela

Portas oficiais: `NAV_DESTINATIONS` em `lib/navigation/registry.ts`. Abaixo, as telas que tocam conversa / contato / lead / funil / demanda. Telas só de IA/config entram resumidas.

### 3.1 Atendimento

#### Início
- **Rota:** `/app/inicio`
- **Objetivo:** checklist de configuração (WhatsApp, conhecimento, IA).
- **Usuário:** dono / manager no primeiro dia.
- **Dados:** itens do onboarding Simple Mode.
- **Ações:** atalhos para Meu Negócio, Conexões, Funis.
- **APIs:** onboarding / business setup.
- **Relação:** não é cockpit diário (saiu da sidebar para não estourar a dobra).
- **Funciona:** primeira impressão.
- **Incompleto:** some da rotina depois de “pronto”.
- **Cliques até o Inbox:** 1 (menu) ou ⌘K.

#### Caixa de entrada
- **Rota:** `/app/inbox` (`?id=` abre conversa). `/app/inbox/[id]` redireciona.
- **Objetivo:** atender WhatsApp com humano e IA lado a lado.
- **Usuário:** agent+.
- **Layout:** lista + fio + lateral CRM (`InboxLayout`, desktop `xl+`; mobile: Sheet “Ficha”).
- **Dados da lista:** preview, não lidas, assignee, filtros Fila / Minhas / Todas / Fechadas / IA.
- **Header:** Assumir, Liberar, Transferir, Pausar/Devolver IA, Lembrar (snooze), Fechar.
- **Composer:** texto, mídia, notas internas, respostas rápidas.
- **Lateral:** ver §11 e inventário da ficha abaixo.
- **APIs:** `GET/PATCH /conversations`, `claim/release/transfer/close/snooze/pause-ai/reactivate-bot`, `GET .../messages`, `POST /messages`, `GET /contacts/{id}/crm-summary`, `POST /leads`, `PATCH /demandas/{id}`, `PATCH /contacts/{id}`, copilot/ai-actions.
- **Tabelas:** `conversations`, `messages`, `contacts`, `crm_leads`, `demandas`, `crm_lead_activities`.
- **Funciona:** conversar, assumir, transferir, silenciar bot, taguear, criar lead no default.
- **Incompleto:** não escolhe funil/etapa/responsável do *negócio*; leads da ficha sem link; sem temperatura; sem data no próximo passo; sem agenda.
- **Duplicado:** responsável da conversa ≠ dono do lead; tags de contato ≠ tags de conversa ≠ tags de lead.
- **Confunde:** botão “Lead” parece “marcar esta conversa”, mas abre cadastro de oportunidade; “Lembrar” não é próximo passo comercial.
- **Cliques típicos:** Assumir = 1; criar lead = 3–6; ir ao funil do lead = 4+ (sair da tela).

#### Radar
- **Rota:** `/app/radar`
- **Objetivo:** demandas/leads que esfriaram (`GET /api/v1/leads/at-risk`).
- **Usuário:** agent+.
- **Dados:** buckets `em_dia` / `em_voo` / `em_risco` / `critico` (`crm_lead_risk_states`).
- **Ações:** abrir o caso (lista); não qualifica.
- **Relação:** lê `crm_leads.last_activity_at` + duração da etapa + follow-up em voo. **Não lê a Inbox.**
- **Funciona:** anti-morte do negócio.
- **Incompleto:** invisível na conversa; temperatura (quente/morno/frio) é outra tabela.
- **Confunde:** “Radar” vs “Alertas” (`/app/ai/inbox` = avisos da IA, outra coisa).

#### Agenda
- **Rota:** `/app/agenda`
- **Objetivo:** grade de `calendar_appointments` (contato, horário, dono; Google opcional).
- **Usuário:** quem atende.
- **Ações:** marcar / ver / filtrar.
- **APIs:** `/api/v1/agenda`.
- **Relação:** `contact_id` obrigatório; `conversation_id` opcional. Lead liga por `crm_lead_links.target_kind='appointment'`.
- **Funciona:** calendário de verdade.
- **Incompleto:** **zero** entrada a partir da Inbox (`components/inbox` não cita agenda).
- **O que poderia ser feito na Inbox:** “Próximo passo com hora” reusando este modelo, sem nova entidade.

#### Respostas rápidas
- **Rota:** `/app/templates`
- **Objetivo:** scripts do composer.
- **Usuário:** agent+ (share é capacidade, não porta).
- **Relação:** só Inbox. Não toca lead.

### 3.2 CRM

#### Funis (lista)
- **Rota:** `/app/kanban`
- **Objetivo:** escolher/criar/renomear/arquivar funil; abrir o quadro.
- **Usuário:** todos vêem; manager+ escreve.
- **APIs:** `GET/POST /api/v1/pipelines`, PATCH/DELETE por id.
- **Tabelas:** `crm_pipelines`.
- **Funciona:** múltiplos funis (COMERCIAL MOOPE + perfil).
- **Confunde:** URL ainda é `/kanban`; o comercial pensa que “Funis” é o quadro, mas é a *lista*.
- **Por que o usuário abre isto:** porque a operação de etapa **não cabe na Inbox**. Se coubesse, esta tela viraria visão gerencial + configuração rasa.

#### Quadro do funil
- **Rota:** `/app/pipelines/[id]` (`?lead=` abre dossiê)
- **Objetivo:** ver e mover oportunidades.
- **Dados do card:** título, valor, dono, tempo no estágio, score/faixa, próxima ação da IA, preview da conversa, tag canônica.
- **Ações:** drag-and-drop, menu (editar, mover, responsável, ganho, perdido, reabrir), filtros (busca, dono, origem, status, tag, atrasados), Novo lead.
- **APIs:** `GET .../board`, `POST /leads/{id}/move|win|lose`, `PATCH /leads/{id}`.
- **Funciona:** operação comercial do GO (menu + persistência). Arrasto Playwright instável; menu cobre.
- **Incompleto no card:** origem e telefone não aparecem no orçamento visual (origem só no filtro/dossiê).
- **Duplicado:** “Novo lead” aqui vs botão Lead na Inbox (dois formulários, um sem escolha de funil).

#### Dossiê do lead (sheet no quadro)
- **Rota:** mesma do quadro (`?lead=`) ou `/app/leads/[id]` → redirect para o quadro.
- **Objetivo:** entender o negócio sem cinco telas.
- **Dados:** título, valor, etapa, origem, criado, última atividade, motivo de perda, dono, score, conversa, timeline, formulário.
- **Ações:** editar campos, salvar (não fecha), Ver contato.
- **Falta:** tipo da pessoa; temperatura editável; próximo passo datado; escolher funil.

#### Etapas do funil
- **Rota:** `/app/settings/tenant/pipelines`
- **Objetivo:** criar/renomear/reordenar/arquivar colunas; papel ganho/perda; mapeamento do agente.
- **Usuário:** manager+.
- **Não é** operação diária. É configuração.

#### Contatos (lista)
- **Rota:** `/app/contacts`
- **Objetivo:** agenda da organização.
- **Dados:** nome, telefone/e-mail, tags, origem, última atividade, ativo/bloqueado, ícone de conversa.
- **Ações:** buscar, filtrar tag/origem, Novo, Importar CSV, Atualizar do aparelho, abrir Inbox, Importar conversa.
- **APIs:** `GET/POST /contacts`, import, sync WAHA.
- **Não mostra:** tipo, lead aberto, etapa, temperatura, responsável, próximo passo.
- **Função real hoje:** **agenda + ponte para o fio**. Não é CRM de oportunidade.

#### Contato (dossiê)
- **Rota:** `/app/contacts/[id]`
- **Objetivo:** ficha da pessoa (visão geral, timeline, LGPD).
- **Ações:** Editar, Importar conversa, anonimizar (admin), propostas de dado da IA.
- **Não tem:** Criar lead, Adicionar ao funil, Lembrar, tipo, temperatura.
- **Conversa:** `ConversaNoDossie` se já houver fio.

### 3.3 Agente de IA (o que o comercial esbarra)

| Tela | Rota | Papel operacional |
|---|---|---|
| Assistentes | `/app/ai/agents` | Configurar quem atende |
| Automações | `/app/ai/followups` | Mensagem se o cliente some — **não** é “ligar amanhã 10h” do vendedor |
| Roteadores | `/app/ai/routers` | Quem pega a conversa; quando o humano assume |
| Alertas | `/app/ai/inbox` | `agent_inbox_items` — QR, handoff, job morto. **Não é a Caixa de entrada** |
| Casos | `/app/ai/cases` | Escalação do agente (`agent_cases`) |
| Propostas | `/app/ai/proposals` | Melhoria do agente |
| Execuções / Uso | `/app/ai/runs`, `/app/ai/usage` | Diagnóstico e teto |
| Conhecimento / Memória / Skills / Credenciais / Provedores | hub IA | Ensinar e ligar modelo |

**Não remover** Assumir / Devolver IA / follow-up. Só não misturar com qualificação comercial.

### 3.4 Canais e análise

| Tela | Rota | Relação com o fluxo |
|---|---|---|
| Conexões | `/app/connections` | Nasce o WhatsApp; sem isto não há Inbox |
| Integração MOOPE | `/app/integrations/moope` | Cadastro/eventos de frota ou Facejus |
| Webhooks | `/app/webhooks` | Saída para outros sistemas |
| Desempenho | `/app/metrics` | Funil e atendente, 30 dias — gerencial |
| Evolução da IA | `/app/ai/evolution` | Qualidade do agente |
| Audit Log | `/app/audit` | Quem fez o quê |

### 3.5 Telas satélite que o comercial quase não usa, mas existem

`/app/settings/atendimento` (distribuição / visibilidade / modo IA), `/app/team`, `/app/settings/business` (Meu Negócio), `/app/settings/tenant/agenda` (tipos de compromisso), `/app/inicio`.

---

## 4. Modelo de dados funcional atual

### 4.1 Respostas diretas

| Pergunta | Resposta (coluna) |
|---|---|
| Conversa pertence a contato? | **Sim.** `conversations.contact_id` NOT NULL |
| Contato pode ter vários leads? | **Sim.** `crm_leads.contact_id` nullable, sem unique |
| Lead referencia conversa? | **Não por FK.** Opcional: `crm_lead_links (target_kind='conversation')`. Nascimento grava `conversation_id` só no *payload* da activity |
| Conversa conhece o lead? | **Não.** Sem `lead_id` em `conversations` |
| Lead conhece pipeline/stage? | **Sim.** `pipeline_id`, `stage_id` NOT NULL |
| Existe customer/client? | **Não.** “Cliente” é vocabulário do funil (`crm_pipelines.vocabulary`) ou etapa de ganho |
| Classificação do contato? | **Não.** Só `tags[]` e `source` |
| Responsável? | **Três:** conversa `assigned_to_user_id`; lead `owner_user_id`/`owner_agent_id`; demanda `dono_user_id` |
| Temperatura? | **Sim, no lead:** `crm_lead_scores.ai_probability_band` ∈ frio/morno/quente. Calculada, com histerese. **Não há override manual na UI** |
| Tags? | Três arrays: contato, conversa, lead |
| Origem? | `contacts.source`, `crm_leads.source` (vocabulário comercial recente), `demandas.origem` (enum operacional) |
| Demanda? | Tabela `demandas` + ponte `demanda_conversas` M:N |
| Próximo passo? | `demandas.proximo_passo` + `proximo_passo_em`; `lead_state.next_action` (agente); **não** em `crm_leads` |
| Timeline / activity? | `crm_lead_activities` no lead; Inbox mostra recorte via crm-summary |
| Tarefa / lembrete? | Snooze da conversa; agenda; follow-up de IA; cron. Sem “task” genérica |
| Um lead aberto por contato no ingest? | **Sim, por desenho.** `garantirLeadDaConversa`: se já há lead `open`, não cria outro. Fecha (won/lost) e a pessoa volta a escrever → nasce outro |

### 4.2 Como é hoje ( Mermaid )

```mermaid
flowchart TD
  WA[WhatsApp / canal] --> CT[contacts]
  CT --> CV[conversations]
  CV --> MSG[messages]
  CT --> LD[crm_leads]
  LD --> PL[crm_pipelines]
  LD --> ST[crm_stages]
  LD --> OW[owner_user_id / owner_agent_id]
  CV --> AS[assigned_to_user_id]
  CT --> DM[demandas]
  DM -.-> CV
  LD -.-> SC[crm_lead_scores.band]
  LD -.-> RS[crm_lead_risk_states]
  LD --> AC[crm_lead_activities]
  CT --> AG[calendar_appointments]
  CT --> FU[followup_enrollments]
```

A seta pontilhada = existe no banco, **fraca ou invisível na UI**.

---

## 5. Problemas encontrados

1. **Três donos, uma pessoa.** Quem “é responsável” depende da tela. O comercial pergunta uma coisa só.
2. **Três “próximos passos”.** Demanda (texto), snooze (hora relativa da conversa), agenda (compromisso), next_action da IA. Nenhum é o “ligar amanhã 10h” no mesmo controle.
3. **Três funis mentais.** Quadro humano, `lead_state` do agente, estado da demanda. Certo no schema; mortal na cabeça do leigo se todos aparecerem.
4. **Inbox cria lead só no funil padrão.** COMERCIAL MOOPE some se não for `is_default`.
5. **Leads da ficha são mortos.** Título + status + valor. Sem etapa, sem clique, sem “abrir no funil”.
6. **Temperatura existe e ninguém mexe.** Score é da IA; o vendedor não pode dizer “está quente” com um toque.
7. **Não há tipo da pessoa.** Cliente que pede suporte continua parecendo lead se o card ainda estiver aberto — ou some do Radar se o card foi ganho.
8. **Histórico antigo depende de ingest ou import.** Conversa parada não nasce lead sozinha. Importar conversa está em Contatos, não na Inbox.
9. **Vocabulário ainda compete.** Lead / negócio / cliente / demanda / alerta / caso / automação / lembrar.
10. **Kanban é o único lugar que fecha o ciclo comercial** (mover, perder, reativar). Por isso vira ilha obrigatória.

Nenhum destes é S1. São falhas de **continuidade de superfície**.

---

## 6. Número de cliques

Medido no código e nas jornadas já rodadas (Frotas + e2e), não em chute.

| AÇÃO | CLIQUES HOJE | PROBLEMA | CLIQUES IDEAIS |
|---|---|---|---|
| A. Conversa nova → lead | **0** se o ingest rodou no funil default; **3–6** se for pelo botão Lead (dialog) | Lead some no default; dialog pede título/origem/etapa de novo | **1–2** (confirmar funil+etapa na ficha) |
| B. Conversa antiga → funil | **4–8** (Contatos → importar? → Inbox → Lead → dialog) ou **0** se já havia lead aberto no default | Sem “esta conversa, este funil, esta etapa” | **2–3** |
| C. Lead → marcar como cliente | **5–7** (Funis → quadro → achar card → ganho) | “Cliente” não é tipo; é *won* ou vocabulário | **2** (tipo na ficha **e/ou** ganho) |
| D. Cliente → abrir atendimento | **3–4** (Contatos → ícone chat) se o fio existe | Sem tipo cliente; sem fila “suporte” | **1** (Inbox já aberta + badge Cliente) |
| E. Conversa → responsável | **1** Assumir / **2–3** Transferir | Só dono da *conversa* | **1–2** (e opcionalmente espelhar no lead) |
| F. Conversa → lembrete | **2** (Lembrar → 1h/3h/24h) | Não é compromisso comercial | **2** (texto + data/hora, gravando demanda ou agenda) |
| G. Contato → WhatsApp | **1** se `conversa` existe; **2+** se precisa importar | Importar não está na Inbox | **1** |
| H. Lead → mover estágio | **3** (menu) ou **1** gesto (arrasto no desktop) | **0 caminhos na Inbox** | **1–2** na ficha |
| I. Lead → perdido | **4–5** no Kanban (menu + motivo + confirmar) | Overlay dossiê × dialog; Inbox não faz | **2–3** |
| J. Perdido → reativar | **2** no Kanban | Inbox não faz | **1–2** |

Meta 1–3 cliques: **A (manual), B, C, H, I, J falham** se o usuário começa na conversa. E e G já estão perto.

---

## 7. Fluxos atuais

### 7.1 Mensagem nova (hoje)

```
WA → contato upsert → conversa → mensagem
  → garantirLeadDaConversa (1 open no funil default, 1ª etapa)
  → Radar passa a enxergar
  → Inbox: humano assume se quiser
  → para mudar de etapa: sair para Funis
```

### 7.2 Conversa antiga / agenda importada

```
Contatos → Importar conversa (WAHA history) → nasce/atualiza o fio
  → lead SÓ se houver ingest posterior ou clique em Lead
```

### 7.3 Segundo negócio da mesma pessoa

```
Fecha o lead (won/lost) → pessoa fala de novo → ingest cria OUTRO lead
  OU Inbox → Lead → NewLeadDialog (pode criar segundo open; ingest não)
```

Arquitetura correta: **1 contato, N leads**. Ingest protege contra N cards por *mensagem*. A UI ainda não conta essa história.

### 7.4 Cliente que pede suporte (hoje)

Não há ramo. Cai na mesma Inbox, mesmo funil se o lead ainda estiver `open`, ou some do quadro se já ganhou. Roteador de IA pode mandar para outro agente — configuração, não tipo da pessoa.

---

## 8. Benchmark de mercado

### O que o mercado faz (padrões, não cópia visual)

| Padrão | Quem usa bem | Essência |
|---|---|---|
| **Qualification sidebar** | HubSpot no Outlook/Gmail, Close, Kommo no chat | Estágio, dono, valor, último toque, next task **ao lado da mensagem** |
| **Uma ação primária por contexto** | Front (Open / Later / Done), Intercom | Inbox prioriza *o que fazer agora*, CRM é detalhe |
| **Deal = objeto, Person = objeto** | HubSpot, Pipedrive, Attio | Nunca fundir pessoa e oportunidade |
| **Lifecycle ≠ pipeline** | HubSpot (lead/MQL/customer) + deal stages | Tipo da pessoa ≠ coluna do funil |
| **Next action obrigatória** | Pipedrive (activities), Close | Card sem atividade futura é lixo |
| **Owner único aparente** | Pipedrive, Close | Um dono visível; o resto é avançado |
| **Labels, não taxonomia infinita** | Front, Intercom | Poucas tags canônicas |
| **Command palette / atalhos** | Attio, Linear-like CRMs | ⌘K o MOOPE já tem |
| **Progressive disclosure** | Attio, Front | Ficha curta; o resto no dossiê |

### O que o MOOPE já faz

- Inbox compartilhada com Assumir / IA / snooze.
- Contato ≠ lead no banco (e reuso por telefone no criar lead).
- Nascimento automático de lead no default.
- Quadro com dono, score frio/morno/quente, risco, preview da conversa, atalho Inbox.
- Demanda com próximo passo (texto) na ficha.
- ⌘K e navegação por jornada.
- Dossiê de lead com timeline.

### O que recomendamos (não copiar Kommo/Pipedrive)

Não virar “Pipedrive com WhatsApp colado”. O MOOPE já escolheu **conversa como centro do dia**. O padrão a roubar é o da **sidebar de qualificação** (HubSpot/Close/Kommo), não o de mais colunas no board.

O quadro continua sendo a **visão do time**. A Inbox vira o **lugar onde se decide**.

---

## 9. Princípios UX recomendados

1. **A conversa é o cockpit.** Qualificar, organizar, dar próximo passo sem trocar de rota.
2. **Pessoa ≠ oportunidade.** João é contato. A compra de 2026 é um lead. A de 2027 é outro.
3. **Um responsável aparente.** Mostrar um; sincronizar conversa↔lead por padrão; avançado por baixo.
4. **Um próximo passo aparente.** Texto + quando. Por baixo: demanda e/ou agenda. Nunca quatro nomes.
5. **Funil default na ficha; funis múltiplos no quadro.** Operação diária no default/comercial; gerência no Kanban.
6. **Temperatura é override humano, score é sugestão.** Reusar `ai_probability_band`.
7. **Tipo da pessoa é lifecycle, não etapa.** Cliente ganho não some da Inbox.
8. **Zero formulários longos no caminho quente.** Dialog de Novo Lead fica para valor/data/tags.
9. **Não criar entidade se já existe coluna.**
10. **Não implementar IA nesta evolução de UX.** Só não quebrar Assumir / Devolver / automação.

---

## 10. Arquitetura funcional proposta

Sem tabelas novas no P0, exceto se o tipo da pessoa virar coluna (P1).

```
CONTATO (pessoa)
  tipo?          → tags canônicas agora; coluna depois
  conversas[]    → já tem
  leads[]        → já tem
  demandas[]     → já tem

LEAD (oportunidade)
  funil + etapa  → já tem
  responsável    → já tem
  origem         → já tem
  temperatura    → já tem (band); falta escrita humana
  conversa ativa → resolver pelo contact_id + last_message

PRÓXIMO PASSO (um controle)
  escreve demandas.proximo_passo + proximo_passo_em
  se tiver hora, opcionalmente espelha calendar_appointments
```

### Como deveria ser

```mermaid
flowchart TD
  WA[WhatsApp] --> CV[Conversa]
  CV --> CT[Contato]
  CT --> LD[Lead aberto ou novo]
  LD --> ST[Etapa do funil escolhido]
  LD --> OW[Responsável único aparente]
  LD --> TP[Temperatura]
  DM[Próximo passo] --> LD
  DM --> CV
  ST -->|ganho| CLI[Tipo Cliente no contato]
  ST -->|perdido| RT[Reativar / novo lead depois]
```

---

## 11. Inbox proposta

**Objetivo:** qualificar e dar prosseguimento **sem sair do fio**.

**Informações (acima da dobra da ficha):**
- Nome + telefone
- Tipo da pessoa (se existir)
- Lead aberto: funil, etapa, responsável, temperatura, origem
- Próximo passo (texto + quando)
- Estado da conversa (você / IA / fila)

**Ações primárias:**
- Assumir / responder (já existem)
- Definir etapa (select)
- Definir próximo passo
- Marcar perdido / reabrir (progressive)

**Ações secundárias:**
- Trocar funil, criar *outro* lead, tags, Ver contato, Abrir no quadro, Agenda, Devolver IA

**Remover / esconder da dobra:**
- Pedidos recentes (e-commerce) se o tenant não tem Nuvemshop
- Assistente IA pode ir para accordion
- Duas seções de tag (fundir “etiquetas” com um vocabulário)

**Mover:** formulário longo de Novo Lead para “mais opções”.

**Reutilizar:** `POST /leads`, `POST /leads/{id}/move`, `PATCH /leads`, `PATCH /demandas`, `PATCH /contacts`, board `?lead=`.

**Fluxos:** Inbox → quadro (`/app/leads/{id}`); Inbox → contato; quadro → Inbox (`ConversaSlot` já faz).

---

## 12. Contatos proposto

**Função:** **base única de pessoas/empresas.** Não é o funil.

**Colunas/cards:** nome, telefone, tipo, lead aberto (etapa), temperatura, responsável, última conversa, próximo passo.

**Ações rápidas:** Abrir conversa, Adicionar ao funil / Novo lead, Lembrar.

**Remover da identidade da tela:** a ideia de que Contatos “é o CRM”. O subtítulo atual (“quem já está no aparelho…”) é honesto para sync, ruim para venda.

**Reutilizar:** lista + busca BR + importar conversa + `open-with-contact`.

---

## 13. Funil proposto

**Papel:** visão gerencial e lote. Não é onde se *nasce* o dia.

**O card mostra só:** pessoa/empresa, temperatura, responsável, última mensagem, tempo sem resposta, próximo passo, origem.

**Ações rápidas:** abrir conversa (já), mover, lembrar, perdido.

**Filtros que passam a fazer sentido:** temperatura, sem próximo passo, sem resposta, tipo cliente vs lead.

**Por que ainda abrir Funis:** reunião de pipeline, meta, “quem está emperrado”, reordenar etapas, segundo funil (suporte vs comercial).

---

## 14. Dossiê proposto

Um dossiê **da pessoa**, com abas: Conversas · Oportunidades · Agenda · Timeline.

O sheet atual do lead continua sendo o dossiê **do negócio** (valor, perda, custom fields).

Hoje `/app/contacts/[id]` é ficha cadastral + timeline. `/app/leads/[id]` só redireciona ao quadro. Falta a costura.

---

## 15. Agenda / próximos passos

**Não criar “tarefas”.**

Ordem de reúso:

1. **Controle único na Inbox** → `demandas.proximo_passo` + `proximo_passo_em` (a coluna de hora **já existe**; a UI da ficha propositalmente não a oferece).
2. Se o passo tiver horário de compromisso (visita, demo) → **criar `calendar_appointments`** e linkar.
3. Snooze permanece “sumir desta fila por N horas”, não o próximo passo.
4. Automações de IA permanecem “se parar de responder, o sistema fala”.

Radar já cobra demanda sem passo. É o anti-morte certo — só precisa nascer **na conversa**, com data quando o comercial quiser.

---

## 16. Wireframes

### 16.1 Inbox — ficha direita (proposta)

```
┌ CONVERSA ─────────────────────────────────────────────┐
│ lista          │  mensagens + composer  │ FICHA       │
│                │                        │             │
│                │                        │ João Silva  │
│                │                        │ (48) 9…     │
│                │                        │ Cliente · 🔥│
│                │                        │             │
│                │                        │ Funil       │
│                │                        │ Comercial ▾ │
│                │                        │ Etapa       │
│                │                        │ Qualificado▾│
│                │                        │ Responsável │
│                │                        │ Junior    ▾ │
│                │                        │             │
│                │                        │ Próximo     │
│                │                        │ Ligar       │
│                │                        │ amanhã 10:00│
│                │                        │             │
│                │                        │ [No quadro] │
│                │                        │ [Perdido]   │
│                │                        │ ── mais ──  │
│                │                        │ Tags · IA   │
└───────────────────────────────────────────────────────┘
```

Melhoria em relação ao sketch do briefing: **não** pedir “Status Novo/Lead/Cliente” *e* funil/etapa ao mesmo tempo na mesma hierarquia. Tipo da pessoa em uma linha; o negócio aberto em outra. “Adicionar ao funil” só aparece se **não** houver lead `open`.

### 16.2 Contatos

```
[ Buscar ]  Tipo▾  Temp▾  Responsável▾
João Silva   Cliente  🔥  Junior   Qualificado   há 2h   [💬] [+]
Maria Souza  Lead     🟡  —        Novo Lead     ontem   [💬]
```

### 16.3 Funil (card magro)

```
┌ Oficina Sul          🔥 ┐
│ Carla · Junior          │
│ "ok, manda a proposta"  │
│ Próximo: sex 14h        │
│ Instagram · 2d          │
└─────────────────────────┘
```

### 16.4 Dossiê pessoa

```
João Silva · Cliente · (48)…
[Conversas] [Oportunidades] [Agenda] [Linha do tempo]
  2026 MOOPE    Perdido · preço · Reativar
  2026 Locação  Fechado
```

### 16.5 Agenda

Inalterada na grade. Ganha **origem “próximo passo”** e link “abrir conversa / lead”.

---

## 17. Diagramas Mermaid

### A. Arquitetura atual

```mermaid
flowchart TB
  subgraph canal [Canal]
    WA[WhatsApp] --> CV[conversations]
    CV --> MSG[messages]
  end
  subgraph pessoa [Pessoa]
    CT[contacts]
  end
  subgraph negocio [Negócio]
    LD[crm_leads] --> ST[crm_stages]
    LD --> PL[crm_pipelines]
  end
  subgraph trabalho [Trabalho]
    DM[demandas]
    AG[agenda]
    SN[snooze conversa]
    FU[followup IA]
  end
  WA --> CT
  CT --> CV
  CT --> LD
  CT --> DM
  DM -.-> CV
  LD -.->|só no quadro| UI1[Inbox não move]
  CV -->|Inbox| UI2[Assumir / tag / Lead default]
```

### B. Arquitetura proposta

```mermaid
flowchart TB
  WA[WhatsApp] --> CV[Conversa / Inbox]
  CV --> CT[Contato]
  CV --> Q[Ficha de qualificação]
  Q --> LD[Lead]
  Q --> DM[Próximo passo]
  LD --> ST[Etapa]
  LD --> KN[Quadro = visão do time]
  DM --> AG[Agenda se houver hora]
  CT -->|tipo| LC[Lifecycle Lead/Cliente]
```

### C. Jornada de lead novo

```mermaid
sequenceDiagram
  participant C as Cliente no WhatsApp
  participant I as Inbox
  participant L as Lead
  C->>I: "Quanto custa a MOOPE?"
  Note over I: ingest já pode ter criado lead no default
  I->>I: Ficha: funil Comercial, etapa Novo, dono eu
  I->>L: move ou confirma
  I->>I: próximo passo: proposta sexta 14h
```

### D. Conversa antiga → lead

```mermaid
flowchart LR
  A[Contato + mensagens já no banco] --> B{Há lead open?}
  B -->|sim| C[Ficha edita funil/etapa]
  B -->|não| D[Adicionar ao funil]
  D --> E[POST /leads contact_id]
  E --> F[Mensagens intactas]
```

Arquitetura: **já possível**. Falta a ficha. Importar histórico do aparelho continua sendo passo à parte (WAHA).

### E. Cliente → suporte

```mermaid
flowchart LR
  P[Contato tipo Cliente] --> I[Inbox]
  I --> S{Lead comercial open?}
  S -->|não| D[Demanda de atendimento]
  S -->|sim| A[Humano decide: suporte vs nova venda]
```

Hoje: este losango **não existe**. Roteador de IA pode aproximar, sem tipo.

### F. Lead → venda → cliente

```mermaid
flowchart LR
  N[Novo] --> Q[Qualificado] --> P[Proposta] --> W[Fechado]
  W --> T[Contato.tipo = Cliente]
  T --> I[Próximas mensagens = atendimento]
```

`won` já existe. Persistência do tipo na pessoa **não**.

### G. Relação das entidades

```mermaid
erDiagram
  contacts ||--o{ conversations : tem
  contacts ||--o{ crm_leads : tem
  contacts ||--o{ demandas : tem
  conversations ||--o{ messages : contem
  crm_leads }o--|| crm_stages : esta_em
  crm_leads }o--|| crm_pipelines : pertence
  crm_leads ||--o{ crm_lead_activities : registra
  crm_leads ||--o| crm_lead_scores : temperatura
  demandas }o--o{ conversations : demanda_conversas
  crm_leads ||--o{ crm_lead_links : pode_ligar_conversa
```

---

## 18. P0 / P1 / P2 / P3

| ID | Rec | Pri | Impacto | Esforço | Risco | Dependências |
|---|---|---|---|---|---|---|
| P0-1 | Ficha Inbox: funil + etapa + responsável do **lead aberto** (ou criar no funil escolhido) | P0 | Alto | Médio | Baixo se reusar APIs de move/create | `POST /leads`, `/move`, default vs lista de funis |
| P0-2 | Leads da ficha viram link (`/app/leads/{id}`) e mostram **etapa** | P0 | Alto | Baixo | Baixo | crm-summary já traz leads; falta stage_id/name |
| P0-3 | Próximo passo na ficha com **texto + quando** (`proximo_passo_em`) | P0 | Alto | Baixo | Baixo | coluna já existe; só UI + criar demanda se não houver |
| P0-4 | “Adicionar ao funil” para conversa **sem** lead open (histórica) | P0 | Alto | Médio | Médio (não duplicar se ingest criar na mesma hora) | `garantirLeadDaConversa` + create manual |
| P0-5 | Um responsável aparente: Assumir **pode** copiar `owner_user_id` do lead aberto | P0 | Médio | Baixo | Médio (IA dona do lead) | regra explícita: só se lead.owner vazio ou humano |
| P1-1 | Temperatura editável (override da band) na Inbox/Contatos/card | P1 | Alto | Médio | Médio | hoje band é da IA; precisa “fonte = humano” ou tag |
| P1-2 | Tipo da pessoa (Lead/Cliente/Ex-cliente) | P1 | Alto | Médio | Médio | sem coluna hoje; tag canônica evita migration |
| P1-3 | Card do Kanban: origem + próximo passo; menos score | P1 | Médio | Baixo | Baixo | FilterBar já tem origem |
| P1-4 | Contatos: colunas de etapa/tipo/conversa já quase; criar lead na linha | P1 | Médio | Médio | Baixo | |
| P1-5 | Perdido / reabrir na ficha (mesmo dialog do Kanban) | P1 | Médio | Baixo | Overlay z-index já conhecido | LoseLeadDialog |
| P2-1 | Escolher funil ≠ default na ficha | P2* | Alto se houver 2+ funis | Baixo | Baixo | *sobe a P0 se Comercial MOOPE não for default |
| P2-2 | Unificar tags na ficha | P2 | Baixo | Médio | Confusão de vocabulário | |
| P2-3 | Espelhar próximo passo datado na Agenda | P2 | Médio | Médio | Dois writes | calendar_appointments |
| P2-4 | Filtro Kanban por temperatura / sem passo | P2 | Médio | Baixo | Baixo | |
| P3-1 | Command palette: “mover para Qualificado” | P3 | Médio | Médio | Baixo | ⌘K já existe |
| P3-2 | Coluna `contacts.lifecycle` | P3 | — | Alto | Schema/self-host | só se tag não bastar |
| P3-3 | CRM analytics de origem | P3 | — | Alto | Fora do cockpit | |

\*Se o funil de venda real **não** for o default, P2-1 é P0. Medir na org MOOPE antes de implementar.

---

## 19. Riscos

- **Dois leads open** se a ficha criar enquanto o ingest também criar. Travar no mesmo critério de `garantirLeadDaConversa`.
- **Dono IA vs humano.** Espelhar Assumir no lead sem regra apaga o dono agente (0070).
- **Demanda vs lead.** Ensinar os dois na ficha explode a cabeça. P0 mostra *um* próximo passo; demanda por baixo.
- **Temperatura manual vs score.** Sem marcar autoria, o card pisca de novo (o motivo da histerese).
- **Migration cedo.** Tipo/cliente como coluna agora atrasa o cockpit. Tag canônica primeiro.
- **Copiar Kommo.** Chat-CRM inchado. O MOOPE já tem doutrina de card magro — manter.
- **Mexer em 3B.3 / WORKING** para “provar Inbox”. Não precisa: o modelo se prova no isolado.
- **Esconder Alertas vs Inbox.** O nome “Alertas” já ajuda; não fundir as filas.

---

## 20. Plano recomendado de implementação

Ordem que produz operação real **sem** redesenhar o produto:

**Fase 0 — decisão (1 conversa com o dono)**  
Qual funil é o do dia? Se não for o `is_default`, o seletor de funil entra no P0.

**Fase 1 — cockpit na ficha (P0)**  
1. Enriquecer `crm-summary` com etapa, pipeline, owner, `proximo_passo_em`.  
2. Select de etapa (move) + criar lead se não houver open.  
3. Link “No quadro”.  
4. Próximo passo com data.  
5. Assumir → owner do lead se vazio.

Nada de migration. Nada de tela nova.

**Fase 2 — lifecycle e temperatura (P1)**  
Tipo da pessoa via tags canônicas *ou* um campo em `contacts` se a tag for mentira. Override de band. Perdido/reabrir na ficha. Card magro.

**Fase 3 — Contatos como índice (P1/P2)**  
A lista passa a responder “quem está quente e sem passo”, não só “quem está na agenda”.

**Fase 4 — Agenda como relógio do passo (P2)**  
Só depois do controle único existir.

**Não fazer nesta evolução:** analytics, novo objeto Cliente, fundir demanda e lead, reescrever Kanban, IA de roteamento por tipo.

---

## 21. Inventário da ficha atual (Inbox) — o que já está na lateral

Confirmado em `CRMSidePanel.tsx`:

| Bloco | Hoje | Serve ao painel de qualificação? |
|---|---|---|
| Assistente IA | Copilot + confirmar ações | Secundário (accordion) |
| Contato | Nome, telefone, cadastrar nome | Sim — cabeçalho |
| Tag (contato) | Editor | Secundário |
| Lead | Abre `NewLeadDialog` no **pipeline default** | Quente, mas o dialog é o errado |
| Ver contato | Link | Secundário |
| Tags da conversa | Editor separado | Secundário |
| Demandas abertas | Estado, horas, próximo passo **sem data**; só cria passo se estiver vazio | Quente — é o next action certo |
| Leads recentes | Título, status, valor; **sem clique, sem etapa** | Quente se virar o bloco do negócio |
| Pedidos recentes | E-commerce | Esconder se não houver integração |
| Atividade | Timeline curta | Abaixo da dobra |

O mock do briefing (Status / Interesse / Temperatura / Funil / Etapa / Responsável / Próximo / Adicionar ao funil) **encaixa** assim:

| Conceito do mock | Onde mora hoje | Encaixe |
|---|---|---|
| Contato + telefone | Ficha + `contacts` | Já |
| Status Novo/Lead/Cliente | **Não existe** | Tag ou coluna nova |
| Interesse Comercial | Não existe | Funil *ou* tag; não os dois |
| Temperatura | `crm_lead_scores.band` | Mostrar + override |
| Responsável | Conversa e/ou lead | Um controle, duas colunas por regra |
| Funil / Etapa | Lead; só criáveis no default | Selects na ficha |
| Próximo passo + hora | Demanda texto; hora no banco sem UI | Completar UI |
| Adicionar ao funil | Botão Lead (form longo) | Botão curto se não houver open |

---

## 22. Simulação de gestor (sem semear 20 conversas novas)

Não criei massa nova (esta rodada é estudo; 3B.3 intocada). O isolado Frotas **já tem** o funil COMERCIAL MOOPE com 17 oportunidades, origens, ganhos, perdas com motivo e reativações (`docs/MOOPE_CRM_KANBAN_COMERCIAL_GO_RESULTADO.md`).

O que um gestor **não consegue** fazer nessa base, hoje, sem trocar de tela:

- Olhar a Inbox e ver etapa/temperatura/próximo passo do card.
- Pegar uma conversa antiga da agenda e, na ficha, mandar para “Proposta Enviada” no COMERCIAL MOOPE se o default for outro funil.
- Filtrar “clientes” vs “leads” — a pessoa ganhadora some do quadro e continua só em Contatos.
- Atribuir 3 vendedores pelo mesmo controle na conversa e no card (hoje são campos diferentes).

O que **já consegue:** montar o funil, mover, perder com motivo, reativar, achar contato, abrir o fio pelo card (`ConversaSlot`).

Isso confirma a hipótese: **o Kanban já opera venda; a Inbox ainda não opera CRM.**

---

## 23. Veredito

### 1. O MOOPE hoje permite organizar facilmente conversas antigas em um CRM comercial?

**PARCIAL**

O modelo permite (contato, mensagens, N leads, importar histórico). A Inbox não oferece “esta conversa → este funil/etapa”. O ingest só cobre mensagem **nova** no funil **default**.

### 2. O atendente consegue qualificar uma pessoa sem sair da conversa?

**PARCIAL**

Consegue nomear, taguear, criar um lead (form), marcar texto de próximo passo, assumir a conversa. **Não** consegue etapa, funil à escolha, temperatura, tipo, perdido/reativar, próximo passo com hora.

### 3. Inbox, Contatos, Leads e Funis hoje parecem um único fluxo?

**NÃO**

Quatro portas, três donos, três “próximos passos”. Há atalhos pontuais (card → Inbox, ficha → contato). Não há ida operacional Inbox → etapa.

### 4. Qual é a principal mudança que produziria maior ganho de UX?

**Transformar a ficha direita da Inbox no editor do lead aberto** (funil, etapa, responsável, próximo passo), em vez de um mural de listas + um dialog de criação.

Isso sozinho quebra o caminho Inbox → Contatos → Funis → card → Inbox.

### 5. Quais são os P0 antes de considerar a UX comercial madura?

1. Operar etapa (e criar lead se não houver) na ficha.  
2. Ver e abrir o lead certo, com nome de etapa.  
3. Próximo passo com quando.  
4. Colocar conversa histórica no funil sem perder mensagens.  
5. Um responsável aparente (Assumir alinhado ao lead).  
6. Se o funil de venda ≠ default: seletor de funil na ficha.

### 6. Dá para melhorar substancialmente reutilizando a arquitetura atual, ou precisa mudança estrutural?

**Reutilizar.**

Não falta um “módulo Cliente”. Falta **uma superfície** sobre FKs que já existem. A única mudança estrutural *opcional* é lifecycle da pessoa (tag agora, coluna depois). Temperatura, próximo passo, funil, etapa, N leads por contato, conversa amarrada à pessoa — **já estão no banco**.

---

*Fim do estudo. Nenhuma linha de produto foi alterada nesta rodada.*

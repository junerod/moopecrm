# MOOPE CRM — auditoria visual e UX

**Tipo:** auditoria. **Nada foi redesenhado, migrado, enviado ou publicado.**  
**Data:** 2026-09-11  
**3B.3 / sessão WORKING / VPS / WhatsApp certificado:** **não tocados.**  
**QR:** **não gerado.**  
**Produção:** **não usada.**

---

## 1. Ambiente usado

| Item | Valor medido |
|---|---|
| App | `next start` local em `http://127.0.0.1:3010` |
| Banco | Supabase local `http://127.0.0.1:54321` (Docker Desktop) |
| Org | `E2E Test Org` (`e2e-test-org`) |
| Papel | manager (`e2e-manager@deskcomm.test`) |
| Build | `.next` de 2026-09-11 ~00:14 — **anterior** ao botão Marcar do header (deploy `e83353db`) |
| Funil desta org | **Pedidos** (vocabulário e-commerce: Carrinho abandonado, Aguardando pagamento…) |
| Funil COMERCIAL MOOPE | **ausente** nesta base — não forjamos produção nem o isolado Frotas |
| Dados | seed e2e + cenário local (Marina Souza / lead quente, Auto Locação / cliente, TEC Paulo / equipe, Carlos Mendes) **+ lixo e2e** (Cockpit A/C, Cliente Nascimento, Assistente IA + telefone) |
| WhatsApp real | **não usado** |

`:3001` estava no ar mas quebrado (chunks estáticos 500). A captura válida é `:3010`.

---

## 2. Resoluções testadas

| Viewport | Uso |
|---|---|
| 1440×900 | jornada completa |
| 1280×800 | Início, Inbox, Funis |
| 390×844 | Inbox, Ficha, Funil, Contatos, Meu Negócio, Conhecimento, Assistentes, Automações, Início |
| 768×1024 | **não capturado** nesta rodada |

---

## 3. Jornada executada

| Jornada | O que foi feito | Bloqueio |
|---|---|---|
| A — entrada | Login → Início → Meu Negócio → Inbox | Início não está na sidebar |
| B — atendimento | Fila, Minhas, conversa Marina, cockpit, composer, header | Troca de etapa / próximo passo no desktop some abaixo da IA ou não aparece; build sem Marcar |
| C — funil | Lista → quadro Pedidos → card → drawer | Não há COMERCIAL MOOPE; clique no card abre Inbox, não dossiê 360 |
| D — contatos | Lista → ficha | Nomes e2e; mobile = tabela cortada |
| E — conhecimento | Tela adicionar + testar | Modal extra não capturado |
| F — assistentes | Lista → criar | `/app/ai/agents/new` = **403**; “modo IA” caiu em Distribuição |
| G — automações | Prontas / Minhas / Avançado | Minhas = detritos e2e |
| H — config | Hub, Equipe, Etapas, rota WhatsApp | WhatsApp tentado = **403**; QR não aberto |

---

## 4. Screenshots produzidos

47 PNGs em `docs/ux-audit/screenshots/`. Índice: [`docs/ux-audit/SCREENSHOTS_INDEX.md`](ux-audit/SCREENSHOTS_INDEX.md).

---

## 5. Score por tela

Notas 0–10. Critérios A–J ponderados por tela. **Não suavizado.**

| Superfície | Clareza | Hierarquia | Modernidade | Consistência | Densidade | Descoberta | Espaço | Mobile | Premium | Aprendizado | **Nota** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Login | 8 | 8 | 7 | 8 | 8 | 8 | 8 | — | 7 | 9 | **7.5** |
| Início | 5 | 3 | 5 | 5 | 6 | 4 | 4 | 4 | 4 | 5 | **4.5** |
| Sidebar | 5 | 3 | 5 | 5 | 3 | 4 | 4 | 5 | 4 | 3 | **4.0** |
| Inbox | 5 | 4 | 5 | 5 | 4 | 5 | 5 | 4 | 4 | 5 | **5.0** |
| Cockpit | 4 | 2 | 4 | 4 | 3 | 3 | 3 | 6 | 3 | 4 | **4.0** |
| Funil (lista) | 7 | 6 | 6 | 6 | 7 | 7 | 6 | 6 | 5 | 7 | **6.0** |
| Kanban | 6 | 6 | 6 | 6 | 5 | 6 | 6 | 3 | 5 | 6 | **6.0** |
| Dossiê | 5 | 4 | 5 | 4 | 5 | 4 | 5 | — | 4 | 5 | **5.0** |
| Contatos | 5 | 4 | 4 | 4 | 4 | 5 | 4 | 3 | 3 | 5 | **4.5** |
| Conhecimento | 8 | 7 | 6 | 7 | 7 | 8 | 7 | 6 | 6 | 8 | **7.0** |
| Assistentes | 5 | 5 | 5 | 5 | 5 | 4 | 6 | 5 | 4 | 4 | **5.0** |
| Automações | 7 | 6 | 6 | 6 | 6 | 7 | 7 | 5 | 6 | 6 | **6.5** |
| Meu Negócio | 8 | 7 | 6 | 7 | 7 | 8 | 7 | 6 | 6 | 8 | **7.0** |
| Configurações | 8 | 8 | 7 | 8 | 8 | 7 | 8 | — | 6 | 7 | **7.5** |
| Mobile (geral) | 4 | 3 | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 | **4.0** |

---

## 6. Score geral

### **NOTA GERAL DE UX MOOPE: 5.3 / 10**

O produto **funciona como sistema**. Não **parece** um CRM comercial de 2026.

A primeira impressão (login, hub de config, Meu Negócio, Automações Prontas, Conhecimento) é aceitável. A operação diária (Inbox default, cockpit, sidebar, Contatos, mobile) puxa a nota para baixo. Quem vende o produto mostra o login. Quem usa o produto passa o dia na Inbox — e a Inbox ainda parece **painel admin + messenger**, não command center comercial.

---

## 7. Principais problemas

1. **Inbox default (Fila) esconde as pessoas reais** e mostra telefones / “Assistente IA”.
2. **Cockpit desktop é um mural de widgets vazios**; o negócio (funil, etapa, próximo passo) perde para o copilot.
3. **Cabeçalho da conversa: seis botões do mesmo peso.**
4. **Sidebar longa, IA no meio, Início ausente, CRM comercial afogado.**
5. **Início continua checklist** depois que o org já opera.
6. **Contatos = tabela de backoffice** com nomes de teste e ações por linha.
7. **Identidade visual única (dark shadcn), mas sem hierarquia** — tudo tem a mesma borda, o mesmo card, o mesmo cinza.
8. **Mobile não é o mesmo produto compactado** — é desktop espremido (tabela de Contatos, kanban de uma coluna).
9. **Portas 403** no tour (criar assistente, rota WhatsApp) sem recuperação útil.
10. **Dados sujos e2e** fazem qualquer demo parecer lixo — isso é operacional, mas destrói percepção.

---

## 8. Achados P0 / P1 / P2 / P3

### P0 — trava entendimento ou operação

**UX-01**  
Tela: Inbox (Fila)  
Severidade: P0  
Problema: a lista default é um cemitério de “Assistente IA + dígitos” e threads “Off…” vazias. As conversas humanas (Marina, Carlos, Auto Locação) só aparecem em **Minhas**.  
Impacto: o usuário abre o produto e conclui que “não tem cliente” ou que o sistema é um log de bot.  
Evidência: `03-inbox/inbox-lista-desktop-1440.png` vs `inbox-minhas-desktop-1440.png`  
Recomendação: default operacional = conversas que exigem humano (Minhas + não lidas + sem próximo passo). Fila de IA vira filtro, não porta de entrada.

**UX-02**  
Tela: Cockpit desktop  
Severidade: P0  
Problema: o olho cai em Contato (nome/fone) e **Assistente IA** (“Nenhuma sugestão”). Funil, etapa, responsável e próximo passo estão abaixo da dobra ou ausentes. No mobile a Ficha acerta: Negócio primeiro.  
Impacto: a Inbox não opera o CRM. O comercial não sabe em que etapa está sem ir ao quadro.  
Evidência: `04-cockpit/inbox-cockpit-marina.png` vs `13-mobile/inbox-mobile-ficha.png`  
Recomendação: ver §23. Negócio acima da dobra; IA recolhida.

**UX-03**  
Tela: Identidade da pessoa  
Severidade: P0  
Problema: a maior parte das linhas da Inbox e do Kanban é telefone ou nome de fixture (`Cockpit C mtw31rg`, `Off 178…`).  
Impacto: zero reconhecimento. Parece ERP de homologação, não CRM.  
Evidência: `03-inbox/inbox-lista-desktop-1440.png`, `06-kanban/kanban-quadro-desktop-1440.png`, `07-contatos/contatos-lista-desktop-1440.png`  
Recomendação: rótulo humano obrigatório na lista (já existe `rotulo-do-contato` no código; a UI ainda mostra o lixo). Demo/QA precisa de seed comercial, não de IDs de teste.

### P1 — grande ganho visual / UX

**UX-04** — Header da conversa: Assumir, Liberar, Pausar, Transferir, Lembrar, Fechar no mesmo peso. P1. Screenshot: `03-inbox/inbox-marina-desktop-1440.png`. Uma primária + overflow.

**UX-05** — Sidebar: 16+ itens; grupo AGENTE DE IA compete com CRM; Webhooks / Audit log / Evolução da IA para PME. Início fora da nav. P1. Qualquer screenshot de sidebar.

**UX-06** — Início = checklist eterno + chips “Operação diária”. P1. `02-inicio/inicio-desktop-1440.png`.

**UX-07** — Contatos = tabela admin, “Atualizar/Importar” por linha, mobile ilegível. P1. `07-contatos/*`, `13-mobile/contatos-mobile.png`.

**UX-08** — Kanban mobile não é quadro. CTA “Novo Lead” come a tela. P1. `13-mobile/kanban-mobile.png`.

**UX-09** — Criar assistente 403 para o mesmo papel que vê a lista. P1. `09-assistentes/assistente-criar-desktop.png`.

**UX-10** — Clique no card do Kanban não abre dossiê; abre Inbox. Vocabulário “dossiê” não existe na UI. P1. `06-kanban/dossie-desktop-1440.png`, `kanban-card-aberto-desktop.png`.

### P2 — refinamento

**UX-11** — Excesso de cards/bordas iguais em cockpit, Meu Negócio, Hub IA.  
**UX-12** — Status de assistente em inglês (`archived`).  
**UX-13** — Automações “Minhas” = Fileviewer / Classify (lixo de teste).  
**UX-14** — Hub IA é catálogo de desenvolvedor (Credenciais, Skills, Execuções, Uso e orçamento).  
**UX-15** — Campo senha do login quase invisível contra o card escuro.  
**UX-16** — Filtros do Kanban: pílulas corretas, mas “Buscar por nome, empresa ou…” + 4 dropdowns sem hierarquia.  
**UX-17** — Empty states pobres (“Nenhuma sugestão”, “Nada aconteceu com este negócio ainda”).  
**UX-18** — Meu Negócio duplica bloco “Perfil do negócio”.

### P3 — cosmético

**UX-19** — Ícones Lucide genéricos, sem personalidade.  
**UX-20** — Cyan de destaque inconsistente (sidebar pill vs botão primário vs bolha outbound).  
**UX-21** — Avatar “A1” / “O1” / “EM” sem face.  
**UX-22** — Tabs Prontas/Minhas/Avançado visualmente corretas, copy de Avançado ainda técnica.  
**UX-23** — Date picker `mm/dd/yyyy` no Brasil.

---

## 9. Análise da Inbox

A Inbox **é** o produto. Visualmente é três colunas dark: lista | fio | painel.

**O que funciona**
- Layout de messenger reconhecível.
- Composer com Responder / Nota interna.
- Filtros Fila / Minhas / Todas / Fechadas / IA existem.
- Conversa Marina tem fio legível (pergunta → proposta → documento).

**O que quebra a percepção**
- Default Fila = bots e telefones.
- Cada item da lista: avatar letra + “Assistente IA 178…” + “Quanto custa?” + “há 4 dias”. Densidade de log, não de conversa comercial.
- Sem temperatura, sem etapa, sem próximo passo na **lista**.
- Cabeçalho: nome + “Aberta” + 6 botões iguais. O olho não sabe a ação do momento.
- Espaço horizontal: a lista come ~280px com pouco sinal; o painel come ~320px com widgets vazios; o fio, o que importa, fica espremido.

**Parece ERP antigo?** Não exatamente. Parece **admin shadcn 2024** — o default de todo SaaS que ainda não teve um designer de produto.  
**Parece ferramenta moderna?** Só no tema (dark, radius, cyan). Não na hierarquia.

---

## 10. Análise do cockpit

O cockpit atual é um **mural**:

1. Card Contato (nome, fone, Trocar nome, Tag, Ver contato)  
2. Card Assistente IA (vazio + Gerar sugestão)  
3. Tags da conversa (colapsado, vazio)  
4. Demandas abertas (vazio)  
5. Atividade (abaixo da dobra)

**Tudo o mesmo peso.** Bordas iguais. Títulos iguais. Nenhum bloco diz “isto é o negócio”.

No mobile a Ficha inverte e acerta:

- Contato  
- **Negócio** — “Nenhuma oportunidade aberta” + funil Pedidos + etapa + **Adicionar ao funil**  
- **Próximo passo** — texto + data + hora + salvar  
- Assistente IA  
- Tags / Demandas

Ou seja: **o produto já sabe a ordem certa**. O desktop escondeu.

Caixas demais? Sim. Bordas demais? Sim. Contraste? O dark é ok; falta contraste **semântico** (quente vs frio, atrasado vs em dia). Textos pequenos: labels em caixa-alta cinza, estilo form admin.

---

## 11. Análise do Funil (lista)

Tela esparsa, um card **Pedidos**, CTA visível. Não é feia. É **fina**.

Problema de produto, não de pixel: o comercial espera “COMERCIAL MOOPE” e vê vocabulário de e-commerce (Carrinho abandonado). Nesta org o modelo ativo é Pedidos — coerente com o seed, incoerente com a narrativa de venda do MOOPE. Meu Negócio já admite “Tipo de negócio: Não definido”.

Whitespace sobra. Hierarquia ok. Parece a mesma família do hub de Configurações — um ponto a favor.

---

## 12. Análise do Kanban

**Melhor superfície CRM do tour.** Colunas, contagem, cards, filtros, drawer.

Ainda assim:

- Títulos de card = fixture ou telefone.  
- Valor = `—` / `0,00`.  
- “Sem responsável” + “há X em Carrinho abandonado” em tipo pequeno.  
- Preview de mensagem ajuda, mas compete com o vazio.  
- Drawer do card é o padrão 2026 mais próximo (painel lateral, não modal antigo). Título, descrição, valor, fechamento, origem, tags, Salvar. Falta temperatura, próximo passo e ganho/perdido óbvios no primeiro olhar.  
- “Abrir conversa no Inbox” no drawer — bom. O inverso (Inbox → quadro) não é óbvio no desktop.

**Consistência com Inbox:** mesma skin dark, mas o Kanban parece CRM; a Inbox parece chat. Os dois não se olham: a lista da Inbox não mostra a coluna do quadro.

Mobile: um funil vertical + botão ciano full-width. Não dá para “ver o funil”.

---

## 13. Análise dos Contatos

**Parece agenda de backoffice, não CRM 2026.**

- Tabela Nome / Email / Telefone / Origem / ações.  
- Linhas: `Cockpit A mtwe1evi`, `Cliente Nascimento 062133`, `Assistente IA 178…`.  
- CTAs: Importar CSV e Novo contato — primário claro, conteúdo sujo.  
- Ficha: grade de rótulos (NOME —, EMAIL —, DISPLAY NAME = lixo). Não há papel, temperatura, leads abertos, última conversa rica.  
- “Abrir conversa no Inbox” existe — bom.  
- Mobile: duas colunas (Nome, Email) cortadas; telefone some; nomes quebram. Tabela administrativa **não cabe**.

Ações por linha (Atualizar / Importar) competem com “abrir a pessoa”. Filtros (tag, origem, 100/página) são de operador, não de vendedor.

---

## 14. Análise do Conhecimento

**Melhor tela “IA para leigo” do produto.**

- Título + uma frase que explica o conceito.  
- Chips de assunto (empresa, produtos, preços, horários…).  
- Campo “o que o sistema precisa saber”.  
- Bloco **Testar conhecimento** logo abaixo.

Parece ferramenta de produto, não painel de embeddings. Formulário um pouco longo, mas agradável. Feedback visual do teste não foi exercido até o fim nesta rodada (não há screenshot da resposta). Empty state de “ainda sem fontes” se mistura com o form de adicionar — progressive disclosure ajudaria (lista primeiro, adicionar depois).

---

## 15. Análise dos Assistentes

Lista em cards: um `archived` com ID numérico, um “Bot padrão” rascunho. Status em inglês. Sem CTA primário óbvio de “criar” na dobra capturada. Criar = **403**.

Ainda parece **painel de desenvolvedor de agentes**: modo, conhecimento, archived, Avançado colapsado. Não parece produto comercial de “seu atendente de WhatsApp”.

Wizard de modo de IA **não foi visto**. O arquivo `modo-ia-desktop.png` é Distribuição de atendimento — radios bem compostos, aliás. Essa tela de roteamento é mais clara que a lista de assistentes.

---

## 16. Análise das Automações

**Prontas** é o padrão a copiar internamente: um card, copy humana (“Lembrar cliente se ele não responder”), espera 24h, mensagem de exemplo, **Ativar**.

Abas Prontas / Minhas / Avançado são compreensíveis. A diferença é clara na intenção; na prática “Minhas” é um cemitério de fluxos e2e com nome técnico. Avançado assusta se o leigo cair lá por acidente — o rótulo ajuda.

Não há excesso de abas. Há excesso de **lixo de homologação** na aba do meio.

---

## 17. Análise de Meu Negócio

Uma das telas mais coerentes: perfil + grade de status (Não configurado / Configurado) + Configurar.

Copy no topo (“A operação do dia a dia continua na Inbox e nos Leads”) admite que esta tela **não é** a home. Bom.

Problemas: bloco de perfil duplicado; WhatsApp “Não configurado” / “Nenhum número em uso” enquanto a Inbox está cheia de conversas — dissonância (nesta base local o canal e2e não é o certificado). Cards todos iguais. Ainda assim: leigo entende o que falta.

---

## 18. Análise da sidebar

Grupos: ATENDIMENTO · CRM · AGENTE DE IA · CANAIS · ANÁLISE · (Config / Ajuda / Recolher).

| Pergunta | Resposta |
|---|---|
| Itens demais? | Sim. ~16 destinos + rodapé. |
| Agrupamento correto? | A ideia sim; o peso não. |
| Ícones coerentes? | Lucide genérico, ok, sem personalidade. |
| Principais no topo? | Inbox sim. Funis/Contatos no meio. Início **não está**. |
| IA domina demais? | Sim: 4 itens no grupo + hub “Ver tudo em IA”. |
| CRM comercial suficiente? | Funis + Contatos + Etapas. Etapas é config, não operação. |
| Config mais separada? | Já está no rodapé. Webhooks/Audit deveriam ir para lá ou para o hub IA. |
| Duplicação semântica? | Início chips ≈ sidebar; Meu Negócio ≈ Config hub; Etapas vs Funis; Radar vs Inbox. |

Visual: barra quase preta, item ativo = pílula ciano. Atual o suficiente. O problema é **IA**, não skin.

---

## 19. Análise mobile (390×844)

O chrome (hamburger, org, busca, sino, avatar) funciona.

| Tela | Veredito mobile |
|---|---|
| Início | Checklist + chips. Cabe, mas não opera o dia. |
| Inbox lista | Usável. Nomes ruins iguais ao desktop. |
| Inbox conversa | Header estoura (botões wrap). Thread vazia no shot “Off…”. |
| Ficha | **Melhor cockpit do produto.** |
| Funis | Lista ok. |
| Kanban | Não é quadro. |
| Contatos | Tabela quebrada. |
| Conhecimento | Form empilhado, ok. |
| Assistentes / Automações | Cards empilhados, ok. |
| Meu Negócio | Cards empilhados, ok. |

Sensação: **PWA de admin**, não app comercial. Falta bottom nav das 4 ações (Inbox, Funis, Contatos, Mais). Sem isso o hamburger esconde o produto.

---

## 20. Inconsistências

- Desktop cockpit ≠ mobile Ficha (ordem e conteúdo).  
- Kanban card → Inbox; Contato → ficha admin; nenhum “dossiê” nomeado.  
- Login/branding premium ≠ Inbox operacional.  
- Automações Prontas (humano) ≠ Assistentes (dev) ≠ Hub IA (catálogo).  
- Status PT (`Configurado`) vs EN (`archived`).  
- Datas `mm/dd/yyyy` vs produto BR.  
- “Leads” no Início vs “Funis” / “Pedidos” / “Negócio”.  
- Sidebar sem Início; Início existe.  
- Mesmo papel vê lista de assistentes e toma 403 no new.  
- Cyan = nav ativa **e** mensagem outbound **e** CTA — sem escala de ênfase.

As telas **parecem o mesmo tema**. Não parecem o **mesmo produto mental** (chat ≠ CRM ≠ lab de IA ≠ setup).

---

## 21. Padrões visuais ultrapassados

Presentes, medidos nas capturas:

| Padrão | Onde |
|---|---|
| Excesso de bordas / cards | Cockpit, Meu Negócio, Hub IA, Assistentes |
| Muitos tons de cinza, headings fracos | Quase todas as internas |
| Tabela administrativa | Contatos desktop e mobile |
| Sidebar pesada | Global |
| Badges/botões do mesmo peso | Header Inbox |
| CTA sem prioridade | Header; Kanban mobile inverte (só o Novo Lead grita) |
| Forms densos | Conhecimento (aceitável); drawer do card; ficha contato |
| Tabs ok, mas Avançado exposto | Automações, Assistentes |
| Desktop = mobile esticado | Contatos, Kanban |
| Empty states pobres | Copilot, atividade, “Nada aconteceu…” |
| Skeleton/feedback fraco | Copilot “Carregando…” + vazio |
| Hover/focus pouco visível no dark | Lista Inbox, cards iguais |
| Success/warning/error pobres | Status Configurado é o único semáforo decente |

Não há gradiente grátis nem skeuomorphism. O atraso é **admin-kit**, não “visual de 2014”. Em 2026 isso já é ultrapassado ao lado de Attio / Linear / Close.

---

## 22. Proposta de direção visual

**Personalidade:** CRM operacional noturno, calmo, comercial. Não lab de agente. Não ERP cinza. Referência de *princípio* (não de layout): Linear (hierarquia, whitespace), Attio (pessoas como objeto), Close/Front (inbox que opera negócio), HubSpot (primária óbvia). **Não copiar layout.**

**Densidade:** média. Inbox e Kanban podem ser densos; setup e IA devem ser arejados.

**Radius:** um token só (~10–12px controles, ~14–16px painéis). Hoje já é rounded; o problema não é “mais rounded”.

**Bordas:** 1px só para **agrupar**, não para cada widget. Preferir espaço + peso de tipo.

**Sombras:** quase nenhuma no dark. Elevação = camada (drawer, popover), não card sobre card.

**Cards:** deixar de ser a unidade default. Usar seção com título + conteúdo. Card só para objeto escolhível (funil, automação pronta, assistente).

**Sidebar:** mais estreita, 8–10 itens visíveis, o resto no hub. Item ativo por cor de texto + barra, não pílula ciano gigante.

**Headers de página:** título forte + **uma** primária à direita. Ações secundárias em `⋯` ou command palette (já há busca `K`).

**Tabelas:** Contatos vira lista de pessoas (avatar, nome, papel, último toque, lead aberto). Tabela densa só em Análise / Audit.

**Inputs:** mesmo peso visual email/senha; date BR; inline edit no cockpit.

**Badges / chips:** um sistema — papel (lead/cliente/equipe), temperatura (frio/morno/quente), atraso (vermelho só quando atraso). Hoje ou não existem na lista ou gritam todos iguais.

**Tabs:** no máximo 3. Avançado sempre atrás de disclosure.

**Drawers:** manter o padrão do Kanban (é o melhor). Inbox cockpit = o mesmo drawer, não um mural.

**Modals:** só confirmação destrutiva e wizards curtos. 403 atual é um modal-ilha — fraco.

**Spacing:** escala 4/8/16/24/40. Cortar “card padding + card gap + section gap” empilhado.

**Type:**  
- Página: 22–24 semibold  
- Objeto (nome da pessoa): 16–18 medium  
- Meta (fone, etapa): 13 regular, um único cinza  
- Microcopy de empty: 13, com CTA  

**Ícones:** uma família, tamanho único na nav. Não misturar outline/fill.

**CTA primária:** um ciano por vista. Secundárias ghost. Destrutivas (Fechar, Ignorar) no overflow.

Isto é **sistema**, não “mais sombra / mais gradient”.

---

## 23. Proposta do cockpit

Objetivo: matar o mural. Uma coluna, duas zonas.

```
┌─────────────────────────────────────┐
│ Marina Souza              ● Quente  │
│ (48) 99999-6161 · Lead              │
│                                     │
│ PEDIDOS                             │
│ Aguardando pagamento            ▾   │
│ Responsável · E2E Manager       ▾   │
│                                     │
│ Próximo passo                       │
│ Enviar proposta · amanhã 10:00      │
│                                     │
│ [ Abrir no funil ]                  │
│                                     │
│ ─────────────────────────────────── │
│ Assistente                      ▸   │
│ Tags · Histórico · Mais         ▸   │
└─────────────────────────────────────┘
```

Regras:

1. Identidade + papel + temperatura — sempre.  
2. Funil / etapa / responsável / próximo passo — acima da dobra, **editáveis**.  
3. Uma primária contextual: Assumir **ou** Abrir no funil **ou** Salvar passo.  
4. Copilot, tags, demandas, atividade — disclosure. Empty não ocupa 200px.  
5. Desktop = a Ficha mobile que já existe, não o inverso.

O código de negócio já existe (leads, estágios, demandas, temperatura). A falha é composição.

---

## 24. Proposta da sidebar

**Topo (operação, sempre visível)**  
1. Início (home do dia)  
2. Inbox  
3. Funis  
4. Contatos  

**Meio (trabalho)**  
5. Agenda  
6. Radar  

**IA (um item)**  
7. IA — hub que já existe em `/app/ai` (Assistentes, Automações, Conhecimento, Roteadores)

**Rodapé**  
8. Meu Negócio  
9. Configurações  
10. Ajuda  

Fora da barra (dentro dos hubs): Respostas rápidas, Etapas do funil, Webhooks, Credenciais, Skills, Execuções, Audit log, Evolução da IA, Uso e orçamento.

Radar e Agenda só ficam no topo se tiverem volume real; senão caem em Início como módulos.

---

## 25. Proposta de home (`/app/inicio`)

Depois do setup (3/6 já concluídos nesta org), o checklist **recolhe** e some do primeiro scroll.

**Hoje** vira fila de trabalho, não dashboard de gráfico:

- Conversas pendentes (não lidas / Fila humana)  
- Leads sem próximo passo  
- Agenda do dia (se houver)  
- Propostas / cards parados na etapa atual  
- Atalhos: Inbox, Funis, Conhecimento  

Sem KPI vanity. Sem “mais um analytics”. O Desempenho já existe na nav — deixe-o lá.

Enquanto WhatsApp / conhecimento / tipo de negócio estiverem vermelhos, **uma** faixa no topo (não a página inteira).

---

## 26. Quick wins

Alto impacto / baixo esforço — mudam percepção **sem** design system novo:

1. Default da Inbox = Minhas / precisa de humano.  
2. Nome humano na lista (já há helper de rótulo).  
3. Reordenar cockpit desktop = ordem da Ficha mobile.  
4. Header: 1 primária + `⋯`.  
5. Recolher checklist do Início quando ≥1 item de operação existe.  
6. Esconder Webhooks / Audit / Evolução da IA da sidebar do manager comercial.  
7. Seed de demo sem `Cockpit C mtw…`.  
8. Status `archived` → Arquivado.  
9. Date picker pt-BR.  
10. Empty do copilot em uma linha, não um card.

---

## 27. Matriz impacto × esforço

### Quick wins — alto / baixo
Itens 1–10 da §26.

### Refinos importantes — alto / médio
- Home operacional.  
- Contatos como lista de pessoas.  
- Chips de papel/temperatura na lista e no card (modelo 0203 já no código; UI incompleta neste build).  
- Sidebar reduzida + hub IA como único item.  
- Kanban: valor / responsável / atraso visíveis; mobile = swipe de colunas, não CTA full-bleed.  
- Dossiê nomeado (drawer unificado Inbox↔Kanban).  
- Automações Minhas sem lixo; CTA criar só se o papel puder.

### Redesign estrutural — alto / alto
- Sistema visual (tokens de hierarquia, fim do card-everywhere).  
- Bottom nav mobile + Inbox de verdade no telefone.  
- Command center ( Inbox lista mostra etapa + próximo passo).  
- Wizard comercial de assistente (hoje 403 / painel de agente).

### Cosméticos — baixo
Ícones, cyan da pílula, avatares letra, microcopy de Avançado, sombra do login.

**O que muda percepção rápido:** default da Inbox + nomes + cockpit reordenado + header. Quatro PRs pequenos. Não é redesign de tema.

---

## 28. Top 10 — o que mais faz o MOOPE parecer CRM 2026

| # | Antes | Depois | Impacto | Esforço | Telas |
|---|---|---|---|---|---|
| 1 | Fila de bots/telefones | Fila humana com nome | Alto | Baixo | Inbox |
| 2 | Cockpit = copilot vazio | Cockpit = negócio editável | Alto | Médio | Inbox, Ficha |
| 3 | 6 botões iguais | 1 primária + overflow | Alto | Baixo | Inbox |
| 4 | Início = checklist | Hoje = trabalho do dia | Alto | Médio | Início |
| 5 | Sidebar de lab | 8–10 itens, IA num hub | Alto | Médio | Global |
| 6 | Contatos-tabela | Pessoas + papel + lead | Alto | Médio | Contatos |
| 7 | Card sem valor/dono | Card com sinal comercial | Médio | Médio | Kanban |
| 8 | Lista Inbox sem etapa | Etapa + passo na linha | Alto | Médio | Inbox |
| 9 | Mobile = desktop espremido | Ficha + bottom nav | Alto | Alto | Mobile |
| 10 | Cards/bordas em tudo | Seções + um drawer | Alto | Alto | Global |

---

## 29. Riscos

- Redesign de tema **sem** reordenar informação: o produto continua o mesmo mural, só mais glossy.  
- Encolher sidebar demais e esconder Conhecimento/Automações — o leigo precisa achar, no hub.  
- Home com gráficos: vira vanity, foge do “o que fazer agora”.  
- Limpar seed e2e sem preservar fixtures de teste — quebra CI. Separar org de demo da org de teste.  
- Implementar Marcar/papel só no header e esquecer a lista — o P0 de identidade permanece.  
- Tocar WhatsApp/QR/WORKING “para ficar mais real” nesta auditoria — **proibido e desnecessário**.  
- Julgar o produto só pelo login e pelo hub de Config — nota inflada, venda que devolve no dia 2.

---

## 30. Recomendação final

### Heurísticas (aplicadas, não acadêmicas)

| Heurística | Neste produto |
|---|---|
| Visibilidade do estado | Fraca na Inbox (etapa/passo invisíveis). Boa em Meu Negócio. |
| Mundo real | “Pedidos / Carrinho abandonado” vs venda de serviço. Telefone no lugar de pessoa. |
| Controle | Assumir/Liberar/Fechar existem; estão escondidos no ruído. |
| Consistência | Tema sim; modelo mental não. |
| Prevenção de erro | 403 sem caminho. Fechar no mesmo nível de Lembrar. |
| Reconhecimento | Filtros e chips bons no Conhecimento; Inbox exige memória (qual aba). |
| Flexibilidade | Avançado/IA ricos demais cedo. |
| Estética / mínimo | Falha principal. |
| Recuperação | 403 “Voltar / Voltar Inbox” — genérico. |
| Ajuda | Existe “Como usar” no hub; zero contextual na Inbox. |

### Veredito

**MOOPE CRM — UX VISUAL ATUAL É COMPETITIVA EM 2026: NÃO**

**MOOPE CRM — PRECISA DE REDESIGN VISUAL ANTES DE VENDA EM ESCALA: SIM**

**MOOPE CRM — PRINCIPAL GARGALO É VISUAL OU FUNCIONAL?**  
**Visual + arquitetura da informação.** As peças funcionais (Inbox, funil, lead, conhecimento, automações prontas, setup) já existem. O que impede venda em escala é a **superfície operacional**: a pessoa não vê o negócio na conversa, não vê pessoas na lista, e a IA ocupa o lugar do CRM.

Não é falta de feature para o piloto. É falta de **composição e hierarquia** para o comercial usar sem treinamento — e para o comprador não achar que comprou um painel de agente.

### As 5 primeiras mudanças (quando a Fase 2 existir)

1. **Default da Inbox + nomes humanos** na lista.  
2. **Cockpit = Ficha mobile no desktop** (negócio acima, IA recolhida).  
3. **Header: uma ação primária**, resto no overflow.  
4. **Início operacional** depois do setup.  
5. **Sidebar comercial** (Inbox / Funis / Contatos / Início no topo; IA num item).

Nenhuma das cinco é “trocar o tema”. Nenhuma exige migration. Nenhuma toca WhatsApp.

---

## STOP

Relatório, índice e ZIP. **Sem redesign. Sem push. Sem Fase 2.**

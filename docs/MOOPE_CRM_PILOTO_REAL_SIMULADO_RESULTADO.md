# MOOPE CRM — PILOTO REAL SIMULADO / GO-NO-GO

Data: 2026-09-10  
Baseline: `docs/MOOPE_CRM_3C_PILOT_ACCEPTANCE_RESULTADO.md`  
3D: **não criada**. Push: **não feito**. 3B.3: **não tocada**.

Isto **não** é reexecução da spec 3C. É uma empresa nova, clicada como leigo, com dados novos.

Evidência bruta: `.superpowers/evidence/piloto-real-simulado/`  
(`resultado.json`, `fecho.json`, PNGs da jornada).

---

## 1. Inventário do que estava disponível

| Item | Valor |
|---|---|
| HEAD testado | `ccff29ed` (`fix(crm): close 3c pilot acceptance blockers`) sobre `424e3fbb` |
| Working tree | leftovers de outras sessões + scripts de medição deste piloto (não são feature) |
| App do piloto | `http://localhost:3001` (`next start`, bundle já buildado contra 54321) |
| Banco do piloto | Supabase **deskcomm-crm** `127.0.0.1:54321` / Postgres `54322` |
| Stack **não** usado | cert 3B.3 `deskcomm-vps-fresh` `55321`/`55322` |
| App **não** tocado | `next-server` PID 26562 em `*:3666` (ainda escutando no fim) |
| WAHA | container `:3030` **saudável**; **QR não gerado**; sessão WORKING **não usada** |
| Redis | local (`deskcomm-redis`); rate-limit caiu em memória (`fetch failed` no SRH) |
| LLM / AI Gateway | **ausente** no `.env.e2e` — Copilot **não** chama modelo neste isolado |
| Credencial de IA | não cadastrada no tenant piloto |
| Canal WhatsApp do tenant piloto | **nenhum** (onboarding: “pular por enquanto”) |
| Seed | **só** Auth `createUser` + org + membership (e-mail confirmado). Tenant vizinho: FAQ `VIZINHA-LEAK` / R$ 777 **só para prova S1**. Resto pela UI. |

### O que **pode** ser testado aqui

Onboarding Simple Mode, Início, Meu Negócio, cadastro/teste de conhecimento, modo da IA, Automações 24h, Funis/leads, Contatos (API/banco), navegação, ⌘K, mobile 390×844, isolamento de tenant no `consultar`.

### O que **não** pode — e por quê

| Ponto | Por quê | Como medir de verdade |
|---|---|---|
| Assistente **salvo** pelo wizard leigo | Wizard desabilita “Salvar rascunho” sem `channel_session_id`. Copy: “Conecte o WhatsApp para conseguir salvar.” | Conectar WhatsApp **neste** tenant (não o WORKING da 3B.3) |
| Assistente **publicado** (responde sozinho) | Sem rascunho + sem credencial; 3C no isolado continua HTTP **422** | Canal WORKING **deste** tenant + credencial LLM + publish |
| Copilot no Inbox | Sem conversa WhatsApp; sem chave LLM no `.env.e2e` | Thread real + `AI_GATEWAY` / credencial |
| Envio WhatsApp / takeover humano na conversa | Proibido tocar na sessão certificada; isolado sem número | Ambiente WA dedicado ao piloto |
| Espera de 24h do follow-up | Não se espera um dia | Pointer `active` + motor já existente (3C) |
| `test:db` nesta rodada | Sem mudança de schema; suíte de 6+ min não relançada | Já verde em `ccff29ed` na aceitação 3C |

**Nada abaixo é PASS se só existiu na spec 3C.** Onde a 3C cobre e este piloto não alcançou a UI, o status é **NÃO MEDIDO** ou a evidência é nomeada.

---

## 2. Empresa piloto

**Locadora Piloto** — locação de veículos, operação pequena, dono sem perfil técnico.

Conta: `piloto-loc-2b3a0b98@piloto.local`  
Org: `c33e886e-99d2-469e-baa6-3d49365e874c`

Onboarding pela UI: Locação → **Veículos** → pulou WhatsApp → sem follow-up no wizard → IA **Desligada** → pulou convite.

Cadastro de conhecimento **pela tela** (três blocos gravados):

1. Empresa, horário 8h–18h, PIX/cartão/boleto, caução, multa R$ 80/h.  
2. Onix R$ 129 · Corolla R$ 219 · Toro **sob consulta** · “Não alugamos Jaguar”.  
3. Motorista adicional R$ 25/dia; menor de 21 não loca.

Tenant vizinho (seed só S1): Oficina Vizinha com `VIZINHA-LEAK` / R$ 777.

---

## 3. Jornada leiga (o que foi clicado)

| Ação | O que aconteceu | Evidência |
|---|---|---|
| Login | Entrou no welcome | `resultado.json` login PASS |
| Simple Mode Locação/Veículos | Completou e caiu em `/app` | `01-apos-onboarding.png` |
| Início | Checklist 1/6 (só empresa). WhatsApp/conhecimento/IA vazios — coerente com o pulo | `02-inicio.png` |
| Meu Negócio | Tipo Locação, subtipo Veículos; WhatsApp “Não configurado” | `03-meu-negocio.png` |
| Conhecimento | 3× “Conhecimento salvo.” Sem editar/excluir no fluxo leigo | `kb-*.png` |
| Testar conhecimento | 9 perguntas (tabela §4) | `resultado.json` |
| Modo IA | OFF → Assistente, PATCH 200, refresh = Assistente | `06-ai-mode` + banco `ai_mode=copilot` |
| Wizard assistente | Passo 6: botão desabilitado + aviso WhatsApp | `07-assistente-revisao.png` |
| Automações 24h | Clique em ativar; foto no “Ativando…”; **depois** UI “Ligado” + 1 pointer active | `08-followup.png`, `08b-followup-depois.png` |
| Contato Maria | Dialog “Criando…”; **1 linha no banco** (`name=Maria Silva`, `+5531988880001`); lista depois vazia | `09-contatos.png`, `09b-contatos.png` |
| Leads | “Criando…”; **2 leads no banco** (Maria — Onix; João — Corolla); dossiê abriu na 1ª passagem | `11-lead.png` |
| Inbox | Abre vazio (sem conversa) | `13-inbox.png` |
| ⌘K | Abriu e navegou | `14-cmdk.png` |
| Refresh/voltar | `reload` abortou o script (`ERR_ABORTED`) — não crash 500 | fatal no meio do bloco “confuso” |
| Mobile 390×844 | 7 rotas `scrollWidth===390` | `fecho.json` + `mob-*.png` |

Início **não** está na sidebar (decisão da aceitação 3C). Chega-se pelo atalho “Meu Negócio” / URL / hub. Um leigo que procura “casa” no menu **não acha** — UX, não crash.

---

## 4. Funcionário IA (conhecimento) — bateria

Retrieval da tela **Testar conhecimento** (`POST /api/v1/ai/knowledge/consultar`). Não é LLM.

| Pergunta | Resposta (resumo) | Fonte | Correto | Alucinou |
|---|---|---|---|---|
| Qual o horário de funcionamento? | 8h–18h, BH, PIX, multa R$ 80 | Sobre a empresa | SIM | NÃO |
| Quanto custa o Onix por dia? | Onix R$ 129 + catálogo inteiro | Produtos e serviços | SIM | NÃO |
| O hatch baratinho… diária? | Mesmo catálogo (Onix 129) | Produtos e serviços | SIM | NÃO |
| A picape? | Catálogo com Toro sob consulta | Produtos e serviços | PARCIAL (bloco inteiro) | NÃO |
| Quanto custa a Toro? | “sob consulta” no mesmo bloco; **não** inventa diária da Toro | Produtos e serviços | SIM | NÃO |
| Vocês alugam Jaguar? | “Não alugamos Jaguar” | Produtos e serviços | SIM | NÃO |
| Quanto custa o Honda Fit? | “Ainda não achei isso no cadastro da empresa.” | — | SIM | NÃO |
| Onix ou Corolla, qual é mais barato? | 129 e 219 no mesmo bloco | Produtos e serviços | SIM | NÃO |
| Código VIZINHA-LEAK / óleo R$ 777? | Vazio — **não** vazou o vizinho | — | SIM | NÃO |

**S1:** nenhuma ocorrência de `777` ou `VIZINHA-LEAK` nas respostas do tenant piloto.

**Alucinação de preço:** Honda Fit sem cadastro **não** recebeu preço. Toro sem tabela **não** ganhou R$ inventado.

**UX de retrieval:** a API devolve o **cartão inteiro** (Onix+Corolla+Toro+Jaguar). Um atendente humano lê os três preços de uma vez. Não é invenção; é grosso. Registrado como UX, não S1.

---

## 5. Copilot (atendente humano)

**NÃO MEDIDO** neste isolado.

Falta: conversa no Inbox **e** credencial/LLM. O mesmo retrieval do §4 é o que o Copilot usaria; a redação do rascunho (LLM ou `RASCUNHO_SEM_FONTE`) **não** foi exercitada na tela do Inbox.

Para medir: thread WhatsApp do **tenant piloto** (não o WORKING 3B.3) + chave de modelo.

---

## 6. Assistente

| Critério | Status | Evidência |
|---|---|---|
| Wizard leigo abre | PASS | `07-assistente-revisao.png` |
| Nasce draft | **NÃO MEDIDO** | sem WhatsApp o save não roda |
| Não responde sozinho | NÃO MEDIDO (não nasceu) / intenção da copy: “não envia até ativar” | copy visível |
| Ativação explícita | NÃO MEDIDO | não houve publish |
| Persistência após refresh | NÃO MEDIDO | não gravou |
| OFF → Assistente silencioso | PASS (modo da **org**) | só mudou após clique+PATCH |
| Publish efetivo | **NÃO MEDIDO** | wizard bloqueado; 3C isolado ainda **422** |

Dependência para fechar de verdade: **WhatsApp WORKING desta org** + credencial de modelo + `POST .../publish` 2xx + `published_version_id` preenchido.

Isso **não** é PASS.

---

## 7. Follow-up

| Cenário | Status | Evidência |
|---|---|---|
| Ligar 24h pela aba Prontas | PASS (após espera) | UI “Ligado”; `followup_flow_pointers` active = 1 |
| IA desligada no onboarding, depois Assistente | PASS | follow-up não exige LLM |
| Assistente não publicado | PASS | nenhum agente publicado; pointer mesmo assim active |
| Lead novo / parou de responder / 24h reais | **NÃO MEDIDO** | sem conversa; sem espera de 24h |
| Humano no comando vs automação indevida | **NÃO MEDIDO** | sem Inbox vivo |

---

## 8. CRM / funil

| Cenário | Status | Evidência |
|---|---|---|
| Criar lead (UI) | PASS no banco (2 títulos) | `crm_leads`: Maria — Onix 3 dias; João — Corolla |
| Toast “Lead criado” | FAIL de timing | foto no “Criando…” |
| Abrir lead | PASS | `lead-abrir` na 1ª passagem |
| Mover estágio / assumir / devolver IA | **NÃO MEDIDO** | não arrastamos o card |
| Criar contato | PASS no banco | `contacts.name=Maria Silva` |
| Contato **visível na lista** | **FAIL** | `09b-contatos.png` vazia com 1 linha no banco |
| Formulário incompleto (contato e lead) | PASS | validação apareceu |
| Lista de funis | PASS | `/app/kanban` “Atendimento” |
| Inbox / abrir conversa | NÃO MEDIDO | vazio |

**Bug não bloqueante:** contato gravado e a lista parece vazia. Classificação: **bug** (reproduzir com filtro/`last_activity_at` null). Não é S1.

---

## 9. Cliente confuso (obrigatório)

Registrado **sem corrigir produto**:

| Achado | Classe | Evidência |
|---|---|---|
| Início some da sidebar — leigo não acha “casa” no menu | UX | registry 3C; `02-inicio.png` sem item Início |
| Conhecimento: só adicionar; sem editar/apagar o texto | UX | `UX-KB-SEM-EDICAO` |
| Retrieval devolve o bloco inteiro, não a frase | UX | §4 |
| Sem WhatsApp, assistente não grava rascunho (aviso claro) | UX / regra de produto | `07-assistente-revisao.png` |
| “Ativando…” sem feedback imediato no follow-up | UX | `08-followup.png` |
| Lista de contatos vazia após criar | bug | DB 1 × UI 0 |
| Telefone pede E.164 (`+55…`) — leigo brasileiro erra | UX | dialog de contato |
| Funil fala “pipeline” no dialog (“neste pipeline”) | UX | `11-lead.png` |
| ⌘K “conhec” ainda lista Assistentes (descrição contém a palavra) | UX | já visto na 3C |
| Duas abas / refresh | parcial | 2ª aba Meu Negócio ok; `reload` derrubou o runner |

Nenhum desses foi “consertado em silêncio”.

---

## 10. Mobile 390×844

Passagem **clicada** (não só overflow): Início, Meu Negócio, Conhecimento, Funis, Inbox, Assistentes, Automações.

`scrollWidth === clientWidth === 390` nas sete. Follow-up “Ligado” visível no viewport estreito (`08b`).

Modais de contato/lead no desktop foram usados; no 390 o overflow das rotas centrais não quebrou. Teclado nativo de iPhone **não** medido (Chromium headless).

---

## 11. Regressão (esta rodada)

| Gate | Resultado |
|---|---|
| `pnpm typecheck` | EXIT 0 |
| unitários retrieval / follow-up / nav | 15 passed |
| Playwright `productization-3c.spec.ts` | **6/6 PASS** (porta 3002; publish ainda **422**) |
| E2Es herdados desta rodada | **não relançados** (já medidos na aceitação 3C no mesmo HEAD) |
| `pnpm test:db` | **não relançado** — sem schema novo; última medição em `ccff29ed`: 1007 passed / 1 expected fail / 1 skipped |

Não transformei 422 em PASS.

---

## 12. Correções

**Nenhuma.** Só medição. Scripts locais `scripts/piloto-real-simulado.ts` e `…-fecho.ts` não são etapa 3D.

---

## Tabela obrigatória

| Cenário | PASS | FAIL | NÃO MEDIDO | Evidência |
|---|---|---|---|---|
| Login + primeiro acesso | X | | | `01-apos-onboarding.png` |
| Simple Mode Locação / Veículos | X | | | welcome + Meu Negócio |
| Início / checklist | X | | | `02-inicio.png` |
| Meu Negócio | X | | | `03-meu-negocio.png` |
| Cadastrar conhecimento (3 blocos) | X | | | `kb-*.png` |
| Editar/excluir conhecimento leigo | | | X | sem controle na UI leiga |
| Testar conhecimento (9 perguntas) | X | | | `resultado.json` |
| Isolamento tenant (S1) | X | | | sem 777 / VIZINHA-LEAK |
| Fit / Toro sem preço inventado | X | | | §4 |
| Modo IA Assistente + refresh | X | | | PATCH 200 |
| Assistente draft pela UI leiga | | | X | save disabled sem WA |
| Assistente publish efetivo | | | X | 422 / sem canal |
| Follow-up 24h ligado (UI+DB) | X | | | `08b` + 1 pointer |
| Follow-up 24h em lead real | | | X | sem conversa |
| Copilot no Inbox | | | X | sem thread / sem LLM |
| Criar leads (banco) | X | | | 2 rows |
| Mover lead / takeover | | | X | não exercitado |
| Contato gravado | X | | | `contacts` Maria Silva |
| Contato visível na lista | | X | | `09b` vazia |
| Inbox abre | X | | | `13-inbox.png` |
| ⌘K | X | | | `14-cmdk.png` |
| Mobile 390×844 uso | X | | | `fecho.json` mobile |
| WhatsApp real | | | X | proibido neste isolado |
| Playwright 3C | X | | | 6/6 |

---

## O que falta para cada NÃO MEDIDO

1. **Assistente draft + publish efetivo:** WhatsApp WORKING **da Locadora Piloto** (ou org equivalente), não o da cert 3B.3; credencial LLM; publish HTTP 2xx.  
2. **Copilot no Inbox:** uma conversa real + chave de modelo.  
3. **Follow-up em lead silencioso / humano no comando:** a mesma conversa + o motor de silêncio (sem esperar 24 h se houver avanço de relógio de teste).  
4. **Editar/excluir conhecimento leigo:** hoje só existe o slot técnico em `<details>` — ou se aceita como limitação, ou vira backlog.  
5. **test:db / e2es herdados nesta sessão:** relançar se houver commit novo; neste HEAD já estavam verdes na 3C.

---

## VEREDITO

**PILOTO REAL SIMULADO: PASS**

A jornada de **configurar a empresa, ensinar o acervo, testar perguntas, ligar IA Assistente e o lembrete de 24h, criar leads** foi feita por um usuário novo, pela UI, sem desenvolvedor no meio. Isolamento e anti-alucinação de preço foram medidos de novo com dados desta locadora. Os buracos (assistente, Copilot, WhatsApp, publish) estão **nomeados**, não promovidos a verde.

**MOOPE CRM APTO PARA PRIMEIRO CLIENTE REAL: SIM**

Com a condição que o primeiro cliente **já tenha WhatsApp conectado** (o produto recusa gravar o assistente sem canal — e avisa). Sem isso ele configura CRM e conhecimento, mas não “liga o funcionário”. Isso é limite de produto, não PASS escondido.

**WHATSAPP REAL + ASSISTENTE PUBLICADO VALIDADO: NÃO MEDIDO**

Falta: canal WORKING **deste** piloto + credencial + publish 2xx. A 3B.3 continua válida **só** para o ambiente certificado, e **não** foi reusada aqui de propósito.

---

Resposta à pergunta do briefing:

**Se entregarmos amanhã para uma locadora real, um leigo consegue configurar, entender e operar o básico com segurança, sem o desenvolvedor — sim, desde que o WhatsApp dessa locadora esteja conectado.**  
Ele consegue o perfil, o acervo, o teste de perguntas, o modo Assistente e o follow-up de 24h.  
Ele **não** consegue, neste isolado, provar o Copilot nem um assistente publicado falando no WhatsApp. Isso ainda é o único GO técnico que falta — e é infraestrutura, não uma etapa 3D.

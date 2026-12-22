# MOOPE CRM — Raio-X total do produto

Documento de inventário. **Nenhuma feature foi implementada.** Sem migration, sem QR, sem WhatsApp real, sem push.

## 1. Executive summary

O MOOPE CRM, no commit `bc6ea663`, já é um CRM comercial operável: Inbox com multiatendimento, funil/Kanban, próxima ação única (`demandas`), Agenda, Radar, campanha essencial, supervisão em Desempenho e Retrato MOOPE no cockpit.

O que este raio-x deixa claro:

1. **A Home não é dashboard.** `/app/inicio` é “Hoje pessoal + checklist de setup”. Os KPIs de mercado já existem em `/app/metrics`, `/app/radar` e `/app/agenda`.
2. **O RAG é real e maior que a tela.** Chunking, embedding (`openai/text-embedding-3-small`), pgvector, citation e testar já rodam. A UI vende “documentos” e entrega cola de texto. Upload de PDF existe na API e o indexer **não lê o arquivo**.
3. **Não faltam motores.** Falta expor e compor o que já está no backend.
4. **Próxima implementação: uma só.** Dashboard na Home primeiro (frequência diária, dados prontos). Knowledge 2.0 em seguida, com escopo fechado (expor PDF/MD + consertar o indexer). As duas juntas numa rodada diluem as duas.

## 2. Commit / base

| Campo | Valor |
|---|---|
| HEAD | `bc6ea663` |
| Mensagem | `feat(crm): add campaigns supervision and moope context` |
| Branch | `main` ahead of origin (commits locais do ciclo Mercado Forte) |
| Produto alterado nesta rodada | **não** |

## 3. Rotas

63 páginas em `app/app/**` + onboarding + `/admin` + público. Porta oficial: `lib/navigation/registry.ts`.

Inventário: `docs/product-xray/ROUTES.md` e `routes.csv`.

Grupos do menu: Operação · Trabalho/IA · Integrações · Análise · Organização (hub no rodapé).

## 4. Sitemap

Árvore em `SITEMAP.md` / `SITEMAP.mmd` / `SITEMAP.png`.

`/app` redireciona para Inbox. Hubs: `/app/ai` e `/app/settings`.

## 5. Fluxo comercial

`COMMERCIAL_FLOW.png` — inbound → Inbox → dono → oportunidade → stage → conversa → próxima ação → agenda/alerta → ganho/perda → retrato MOOPE.

Persistência: `contacts`, `conversations`, `crm_leads`, `demandas.proximo_passo`, `calendar_appointments`. Campanha toca contato; lead não nasce no disparo.

## 6. Atendimento / multiatendimento

`MULTIATTENDANCE_FLOW.png` — fila, manual/round-robin, claim, transferência, colisão, nota, resposta, devolução à IA.

Maduro. Bloco 1 cobriu a exposição. Escopo do agente e rodízio têm tela em Distribuição.

## 7. CRM

Funis + quadro + temperatura + won/lost. `lead_state.next_action` continua sugestão da IA até virar `demandas`. Radar lista esfriados e sem passo. Dossiê `/app/leads/:id` é escondido (abre do card).

## 8. Agenda

Grade de compromissos + bloco de obrigações (mesma `demandas`). Tipos em Configurações. Alerta interno WhatsApp é opt-in no membership — não passa pela conversa do cliente.

## 9. Campanhas

Entidade própria (`campaigns` / `campaign_recipients`). Segmento, preview, mock, worker, opt-out, cancelamento, atribuição. Envio real = certificação operacional, não deste raio-x.

## 10. Automações

`/app/ai/followups` (Prontas / Minhas / Avançado). Reusa `automation_rule_runs`. Não é campanha comercial.

## 11. IA

`AI_FLOW.png`. Command da conversa × `AI_MODE` (off / copilot / controlled / autonomous). CONTROLLED colapsa envio para confirmação. Campanha comercial é DENY no Copilot e não dispara em massa no Autonomous.

Copilot e “sugerir resposta” são dois CTAs para o mesmo efeito — unificar UX, não o motor.

## 12. RAG atual

Ver `KNOWLEDGE_RAG_AUDIT.md`.

Pipeline vivo: FAQ colado → `ai_faq_items` → `rag-indexer` → embeddings → `ai_chunks` → `retrieve_top_k_chunks` → agente / copilot / MCP.

Memória (`/app/ai/memory`) **não** é pgvector.

## 13. Upload / document ingestion atual

| Peça | Estado |
|---|---|
| UI de upload | Não — toast “em breve” |
| API multipart PDF/MD | Existe (`/api/v1/ai/knowledge/sources/upload`) |
| Bucket `ai-policy` | Existe |
| Indexer consome o PDF | **Não** — só `ai_faq_items` |
| DOCX / planilha / URL / OCR / Drive | Não existem |

**UPLOAD DOCUMENTAL: PARCIAL.**

## 14. Embeddings / provider

| Item | Valor |
|---|---|
| Modelo | `openai/text-embedding-3-small` |
| Dimensão | 1536 |
| Env | `AI_GATEWAY_API_KEY` **ou** `OPENAI_API_KEY` |
| Path | `lib/ai/embed.ts` + `lib/ai/gateway.ts` |

Sem imprimir segredo.

## 15. MCP

Catálogo grande e real: `crm_*` (contato, conversa, lead, fila, agenda, follow-up, knowledge, time) e `moope_*` (lookup/retrato/oferta — **leitura**). Write genérico na Gestão não existe e não deve nascer no piloto.

## 16. Knowledge 2.0 recomendado

Wireframe: `KNOWLEDGE_2_PROPOSAL.png`.

Escopo fechado da próxima vez que for implementar:

- Abas: Documentos · Texto rápido · Fontes · Testar
- Upload PDF/MD ligando a API existente
- Indexer **ler o blob** da policy
- Estados: enviando / processando / indexando / pronto / erro
- “Organizar com IA” no texto colado — original continua sendo a fonte
- **Fora:** DOCX, URL, OCR, Drive, segundo KB de resumo

## 17. Home atual

`/app/inicio` = header da empresa + checklist de setup (se incompleto) + `HojeOperacional` (4 tiles pessoais + 6 ações + linha de manager + teaser do Radar).

`/app` não é Home — vai para Inbox.

## 18. Dashboard recomendado

Wireframe: `HOME_DASHBOARD_PROPOSAL.png` (+ mobile).

Primeira dobra: atrasadas, quentes sem ação, conversas aguardando, fila da equipe.

Abaixo: KPIs compactos (já em `carregarKpisDeSupervisao`), funil, agenda, equipe/campanha.

**Não criar 12 cards iguais. Não criar warehouse.** Um endpoint `home-snapshot` que reusa demandas + counts + supervisão (manager) + radar teaser.

MOOPE agregado na Home: **não** — só existe retrato por contato.

Gargalo de funil e “última campanha”: dados parciais / ausentes — não inventar no widget.

## 19. Telas fortes

Inbox, Funis/Kanban, Contato 360, Agenda+obrigações, Campanhas (wizard simples), Desempenho, Distribuição, Retrato MOOPE fail-closed, Manual.

## 20. Telas fracas

Conhecimento (esconde o motor), Início (estreita depois do setup), Billing (stub self-host), Memória/Skills/Runs (jargão), Meu Negócio após o setup (perde urgência).

## 21. Duplicidades UX

| Par | Veredito |
|---|---|
| Copilot × sugerir resposta | UNIFICAR UX |
| Agenda × próximas ações | MANTER SEPARADO |
| Radar × Hoje | MANTER SEPARADO |
| Hub IA × Assistentes | MANTER SEPARADO |
| Conhecimento × sources avançado | UNIFICAR UX |
| Templates × HSM | MANTER SEPARADO |
| Métricas × Início | MANTER SEPARADO |
| Meu Negócio × checklist | REDIRECIONAR |
| IA espalhada | ESCONDER AVANÇADO |
| Billing | REMOVER FUTURAMENTE |

Detalhe em `SCREENS_MATRIX.md`.

## 22. Funções escondidas

Upload PDF, conversas→RAG, Nuvemshop→RAG, propostas da IA, availability da equipe, cards avançados de fonte, MCP MOOPE além do retrato.

## 23. Mobile

Operação (Inbox, Funis, Agenda, Campanhas consulta, Desempenho, MOOPE compacto) é usável em 390×844. Montar campanha e configurar IA avançada é desktop-first — aceitável.

## 24. Arquitetura geral

`MOOPE_CRM_SYSTEM_MAP.png`. UI → `/api/v1` → Supabase/RLS/Postgres/pgvector → workers/`event_log`/scheduler → adapters (WAHA, Meta, Zernio, Twilio) → Gestão MOOPE (HTTP fail-closed). Serviços em `TECNOLOGIA_SERVICOS.md`.

## 25. Top 10 melhorias

Pesos pedidos: 30% impacto · 25% frequência · 20% diferenciação · 15% reutilização · 10% esforço/risco.

### IMPLEMENTAR AGORA

1. **Home / dashboard de atenção** — compõe APIs existentes; é a porta diária.
2. **Knowledge 2.0 mínimo** — ligar upload + indexer ler policy; parar de mentir “documento”.
3. **Unificar Copilot e sugerir resposta** — um CTA.

### VALIDAR NO PILOTO

4. Campanha com WhatsApp real (certificação operacional, não feature nova).
5. Retrato MOOPE com Gestão de verdade (quais campos vêm cheios).
6. Se o atendente precisa ver fila da equipe na Home ou só “minhas”.

### BACKLOG

7. DOCX / planilha / URL / OCR.
8. Uma KB version unificada (FAQ + policy + conversa + catálogo).
9. UI para marcar conversa `usable_for_rag`.
10. Gargalo de funil e “última campanha” — só se o piloto pedir número.

## 26. Prioridades — qual implementação vem agora

**Não as duas na mesma rodada.**

**PRÓXIMA IMPLEMENTAÇÃO RECOMENDADA: Dashboard (Home operacional).**

Motivo: frequência diária + dados já medidos + risco baixo + a Home é a primeira impressão depois do setup. Knowledge 2.0 é a imediatamente seguinte (motor já pago, UI mentindo). Fazer as duas juntas vira Refresh disfarçado.

Não abrir Bloco 4, SSO, CSAT, typing, app nativo.

## 27. Conteúdo do ZIP

`docs/MOOPE_CRM_PRODUCT_XRAY.zip` — pasta `product-xray/` com README, rotas, sitemap, fluxos, auditoria RAG, propostas, matriz, inventário, índice visual e screenshots desktop/mobile.

## 28. Riscos

- Tratar este raio-x como backlog infinito.
- Implementar Knowledge 2.0 inventando parsers que não existem.
- Colocar KPI de MOOPE na Home sem fonte org-level.
- Segundo `next dev` no mesmo repo — Next 16 bloqueia; evidência visual usou tours já semeados.
- Login e2e no `:3666` (`.env.local`) não autentica — bancos diferentes. Não se deve semear e2e em produção.

## 29. Conclusão

O produto está inventariado. O ciclo Mercado Forte continua encerrado. A próxima tesoura é **Home que responde “o que precisa de mim agora?”**, depois **Conhecimento que mostra o RAG que já existe**.

---

## Veredito

MOOPE CRM — RAIO-X COMPLETO GERADO: **SIM**

TODAS AS TELAS PRINCIPAIS INVENTARIADAS: **SIM**

FLUXOS PRINCIPAIS DIAGRAMADOS: **SIM**

RAG / KNOWLEDGE AUDITADO: **SIM**

UPLOAD DOCUMENTAL JÁ EXISTE: **PARCIAL**

DASHBOARD HOME POSSÍVEL COM DADOS EXISTENTES: **SIM**

PRÓXIMA IMPLEMENTAÇÃO RECOMENDADA:
**Dashboard**

ZIP GERADO:
`docs/MOOPE_CRM_PRODUCT_XRAY.zip`

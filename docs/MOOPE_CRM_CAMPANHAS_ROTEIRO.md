# Campanhas do CRM — roteiro e onde melhorar

Data: 2026-09-14. Leitura do código em vigor (`app/app/campanhas`, `lib/campanhas`, `app/api/v1/campanhas`). Isto **não** é o aviso em massa da Gestão (lembrete, PIX, fatura, acesso à plataforma).

| Dado | Valor (CONFIRMADO) |
|---|---|
| Rota | `/app/campanhas` · detalhe `/app/campanhas/:id` |
| Wizard | 4 passos no mesmo card (passos 3 e 4 iguais) |
| Envio | Mock — cron marca `sent`, não chama WhatsApp nem e-mail |
| Piso entre destinatários | 5 s (`PROACTIVE_THROTTLE_MS`) |
| Filtros na API | 7 · na tela só 3 (Tag, Papel, Origem) |
| Quem cria / dispara | manager+ · agent só lê |

---

## 1. Antes de clicar

A tela avisa: *Manager e admin criam e disparam. O envio desta rodada é simulado.*

O cron `campaign-dispatch` (a cada 5 min) grava `sent` / `delivered` em `campaign_recipients`. **Não** chama adapter de canal, **não** cria `conversation` / `message`, **não** manda e-mail.

---

## 2. Roteiro do operador (clique a clique)

| Passo | Onde | O que fazer | Quem pode |
|---|---|---|---|
| 0 | Sidebar → **Campanhas** | Grupo Operação. Agent vê a lista; só manager/admin vê **Nova campanha**. | agent lê · manager+ cria |
| 1 | Lista ou empty state | Clicar **Nova campanha**. Abre o wizard **na mesma página** (não é rota nova). | manager+ |
| 2 | **1. Quem receberá** | Preencher Tag e/ou Papel e/ou Origem. Vazio = toda a base (até 5.000 contacts), menos bloqueados / opt-out / sem telefone. | manager+ |
| 3 | **2. Mensagem** | Nome interno + texto. Pode **Salvar rascunho** (status `draft`). Continuar. | manager+ |
| 4 | **3. Revisar** e **4. Enviar** | Conferir preview. **Enviar agora** cria o draft se precisar e chama `POST /start`. | manager+ |
| 5 | Detalhe `/app/campanhas/:id` | Métricas + lista de destinatários (telefone + status cru). **Cancelar** só se Enviando ou Agendada. | agent lê · manager+ cancela |

### O que o operador não vê (e o sistema já faz)

- Consentimento de marketing, bloqueio e telefone obrigatório.
- IA **não** dispara campanha (`authorizeAiAction` de `campaign_dispatch` é recusado).
- Resposta inbound depois de `last_sent_at` vira destinatário `replied` e tenta achar lead aberto.

---

## 3. Telas e campos

### Tela 1 — Lista

Cabeçalho: **Campanhas** / *Disparo comercial essencial: segmento, mensagem, revisão e resultado.*

Cada card: nome (link), badge de status, botão **Cancelar** se `running` ou `scheduled`.

| Status no banco | Rótulo na lista |
|---|---|
| `draft` | Rascunho |
| `scheduled` | Agendada |
| `running` | Enviando |
| `completed` | Encerrada |
| `cancelled` | Cancelada |
| `failed` | Falhou |

### Tela 2 — Wizard (4 passos no mesmo card)

#### Passo 1 — Quem receberá

Filtra a base de `contacts` da organização. Estimativa ao vivo: «N contatos selecionados» + excluídos (bloqueados / opt-out).

| Campo na tela | Tipo | Grava em |
|---|---|---|
| Tag | texto livre | `segment.tags[0]` |
| Papel | texto livre | `segment.papel` |
| Origem | texto livre | `segment.origem` → `contacts.source` |

#### Passo 2 — Mensagem

Nome interno e o texto que cada destinatário recebe. Variáveis válidas: `{{nome}}`, `{{telefone}}`, `{{email}}`. Default: `Olá {{nome}}, sua proposta está pronta.`

| Campo na tela | Tipo | Grava em |
|---|---|---|
| Nome da campanha | texto, até 120 | `campaigns.name` |
| Mensagem | textarea, até 2000 | `campaigns.body_text` |

#### Passo 3 — Revisar

Mostra estimativa + preview com dados **fictícios** (Maria / `+5511999990000` / `maria@exemplo.com`). Mesmo bloco visual do passo 4. Não escolhe canal, horário nem template oficial.

#### Passo 4 — Enviar

Cria draft (se ainda não salvou) e dispara `POST /api/v1/campanhas/:id/start`. Botão **Enviar agora**. Não há barra de progresso — some o wizard e aponta para o detalhe.

### Tela 3 — Resultado

| Métrica na tela | Origem |
|---|---|
| Enviadas | `campaign_recipients` em sent+ |
| Entregues | `delivered_at` preenchido |
| Lidas | `read_at` |
| Respondidas | inbound após o disparo |
| Falharam | `failed` |
| Opt-outs | `skipped` por consentimento |

Destinatário mostra `phone` ou 8 chars do `contact_id` e o status **em inglês** (`pending` / `sent` / `skipped`), embora existam rótulos em português em `lib/campanhas/rotulos.ts`.

### API já aceita — wizard não mostra

| Campo no `POST /api/v1/campanhas` | Para que serve | Buraco na tela |
|---|---|---|
| `channel_session_id` | Qual WhatsApp dispara | Não há seletor de canal |
| `template_id` | Template oficial Meta / Zernio / Twilio | Texto livre no wizard; pack grava em `message_templates` |
| `scheduled_at` | Agendar em vez de agora | Só «Enviar agora» |
| `segment.owner_user_id` | Leads de um atendente | Campo some na tela |
| `segment.pipeline_id` / `stage_id` | Funil e etapa | Campo some na tela |
| `segment.temperatura` | frio / morno / quente | Campo some na tela |
| `segment.contact_ids` | Lista explícita (até 2000) | Campo some na tela |

---

## 4. Como o sistema trata

### Depois de «Enviar agora»

```mermaid
flowchart TD
  wizard[Wizard na lista]
  create["POST /campanhas draft"]
  start["POST /:id/start"]
  mat[Materializa recipients]
  cron[Cron a cada 5 min]
  tick["Lote 20 · piso 5s"]
  guarda[Opt-out / telefone]
  mock[enviarCampanhaMock]
  detalhe[Métricas no detalhe]
  inbox[Resposta → Inbox]

  wizard --> create --> start --> mat --> cron --> tick --> guarda --> mock --> detalhe --> inbox
```

Fontes: `app/app/campanhas/_client.tsx`, `lib/campanhas/worker.ts`, `docker/scheduler/entrypoint.sh` (`*/5` → `api/v1/cron/campaign-dispatch`). Mock **não** cria `conversation` nem `message`.

### Regras que barram destinatário

- `is_blocked`
- `consent.marketing.declined_at`
- sem `phone_number`
- contato anonimizado ou mesclado

Mesma guarda da automação (`checarGuardasDeContato`). Campanha **não** fura bloqueio, mesmo se o segmento pedir.

### Números do worker

- Até 10 campanhas `running` por tick
- 20 destinatários `pending` por tick
- 5 segundos entre envios (`PROACTIVE_THROTTLE_MS`)
- Janela 7h–22h existe no pacing do **canal**, não neste worker mock
- Teto de carga do segmento: 5.000 contacts
- Materialização no `start`: insert **um a um** no mesmo HTTP (risco de timeout em lote grande)

### Status da campanha (máquina)

```
draft → scheduled | running | cancelled
scheduled → running | cancelled | draft
running → completed | cancelled | failed
completed / cancelled / failed → (terminal)
```

### Dois produtos, dois lotes

| | Campanha do CRM | Aviso da Gestão |
|---|---|---|
| Quem recebe | `contacts` do tenant | Locatários da locadora |
| Para quê | Disparo comercial / marketing | Cobrança operacional (lembrete, PIX, fatura, acesso) |
| Canal hoje | WhatsApp implícito, **mock** | WhatsApp **real**, um a um, ~650 ms |
| Onde | `/app/campanhas` | Wizard de avisos da Gestão |

---

## 5. Pack Locadora

Ao ativar o pack, 7 textos viram linhas em `message_templates` (`campaign_keys`), **não** linhas em `campaigns`:

- Volte a alugar com a gente
- Temos condições para uma nova locação
- Seu orçamento ainda está em aberto
- Como foi sua experiência?
- Renovação / prorrogação
- Oferta para clientes antigos
- Novidades da frota

A tela de campanha **não** oferece «usar modelo».

---

## 6. Onde melhorar

E-mail + WhatsApp no mesmo disparo é melhoria real — desde que o corpo nasça do texto já escrito e o visual do e-mail seja um envelope da marca (logo, mensagem, rodapé da locadora), **não** um segundo editor paralelo.

| Onde | Como está | Melhoria | Impacto |
|---|---|---|---|
| Canal | Só WhatsApp implícito; envio é mock | Escolher WhatsApp, e-mail ou os dois, com preview do canal | Alto |
| Corpo do e-mail | Não existe. Preview só renderiza texto WhatsApp | Reusar o texto + layout: logo, mensagem, rodapé com contatos da locadora | Alto — editor extra só se o copy precisar divergir |
| Progresso no disparo | «Enviar agora» some o wizard. Worker no cron a cada 5 min | Fila visível no detalhe (enviados / fila / pulados), como o lote de acesso da Gestão | Alto |
| Segmento | 3 caixas de texto. API já filtra funil, dono, temperatura, IDs | Selects da base + funil/etapa + lista de nomes | Alto — texto livre erra tag e manda para 0 ou para a base toda |
| Passos 3 e 4 | Dois passos iguais (`passo >= 2` mostra o mesmo bloco) | Fundir Revisar+Enviar, ou no 4 escolher canal / agendar / confirmar contagem | Médio |
| Envio real | `enviarCampanhaMock`. Não cria conversation/message. WAHA QR bloqueado | Só ligar canal oficial + template aprovado. QR não vira campanha comercial | Alto |
| Start HTTP | Materializa até 5.000 destinatários no mesmo POST (insert um a um) | Materializar no worker — mesmo tipo de timeout do lote do tenant 9 na Gestão | Alto em base grande |
| Pack Locadora | 7 textos viram `message_templates`, não `campaigns` | «Usar modelo» no passo Mensagem | Médio |

### Desenho recomendado do canal

Um controle no passo **Revisar**: WhatsApp · E-mail · Os dois.

- Sem telefone → só e-mail
- Sem e-mail → só WhatsApp
- Sem os dois → Ignorado, com motivo

HTML do e-mail gerado: cabeçalho com logo da organização, o mesmo texto do template (quebras → parágrafos), rodapé com telefone / e-mail / endereço já cadastrados.

Template oficial Meta **continua obrigatório** para WhatsApp comercial real. E-mail é o segundo cano, não o atalho para furar a regra do QR.

---

## 7. Código lido

- `app/app/campanhas/_client.tsx`
- `app/app/campanhas/[id]/_client.tsx`
- `lib/campanhas/*` (`tipos`, `segmento`, `preview`, `consentimento`, `worker`, `pacing`, `capabilities`, `mock-envio`, `rotulos`)
- `app/api/v1/campanhas/**`
- `app/api/v1/cron/campaign-dispatch/route.ts`
- `docker/scheduler/entrypoint.sh` (`*/5 campaign-dispatch`)
- `lib/business-packs/aplicar.ts` (seeds de campanha → `message_templates`)

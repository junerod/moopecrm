# Protocolo MOOPE — CRM ↔ produto parceiro

Um módulo só. O parceiro declara `kind`: `locadora` | `juridico`. O CRM é o atendimento; o outro sistema continua dono do cadastro (contrato, processo, boleto). Os dois se falam por eventos, não por um copiar a tela do outro.

## Chave

Na tela **Canais → Integração MOOPE** o administrador gera:

| Peça | Uso |
|------|-----|
| URL pública deste CRM | `NEXT_PUBLIC_APP_URL` |
| **Chave de entrada** | `Authorization: Bearer mop_…` — mostrada uma vez, hash SHA256 no banco |
| **Segredo de saída** | HMAC SHA256 do body dos eventos que o CRM manda (`X-Moope-Signature: sha256=<hex>`) |
| URL do webhook do parceiro | POST que o CRM chama |
| `kind` | `locadora` ou `juridico` |

A chave **nunca** vai em query string.

## Menu "Abrir o CRM"

O outro sistema **não** embute iframe. Clique no menu → o backend dele pede um launch e redireciona.

```
POST /api/v1/integrations/moope/launch
Authorization: Bearer mop_…
Content-Type: application/json

{ "email": "mesmo@dos.dois.lados", "path": "/app/inbox" }
```

Resposta: `{ "data": { "url": "https://crm…/api/v1/integrations/moope/entrar?t=…", "expires_in": 90 } }`

O CRM só abre sessão se aquele e-mail **já for membro** da organização. Não cria usuário. Quem usa os dois produtos precisa do mesmo e-mail nos dois lados.

Deep links permitidos: `/app/contacts/:id`, `/app/inbox?id=`, `/app/pipeline?lead=`, `/app/kanban`.

## Eventos que o parceiro MANDA

```
POST /api/v1/integrations/moope/events
Authorization: Bearer mop_…
```

```json
{
  "type": "person.upserted",
  "external_id": "loc-123",
  "payload": {
    "name": "João da Silva",
    "phone": "+5511999998888",
    "email": "joao@exemplo.com"
  }
}
```

| type | vira no CRM |
|------|-------------|
| `person.upserted` | contato (`source=moope`, `source_metadata.moope_external_id`) |
| `contract.changed` | card no funil Locatários + `crm_lead_links` |
| `process.changed` | card no funil Processos + link |
| `debt.changed` | atividade na timeline + move no funil Cobrança se `faixa` cruzar |

`external_id` é único por organização. Reenvio de `contract`/`debt` devolve `{ duplicado: true }` e não cria card de novo.

Reenvio de `person.upserted` **atualiza o contato**: casa o telefone com/sem o nono dígito, cola o `moope_external_id` no fio que já tem `wa_lid`, e **não apaga** o nome do WhatsApp. O nome da locadora fica em `source_metadata.moope_name`. Não funde cadastro.

Não abre inbox e não acorda o agente. Pessoa nova aparece em Contatos; conversa só se alguém importar ou o WhatsApp chegar.

### `contract.changed` / `process.changed`

```json
{
  "type": "contract.changed",
  "external_id": "ctr-88",
  "payload": {
    "person_external_id": "loc-123",
    "title": "Onix 2022",
    "stage": "Negociando contrato",
    "value_cents": 250000
  }
}
```

`stage` é o **nome da coluna** no funil (ex.: `Contrato ativo`, `Em andamento`). Sem match, o card nasce na primeira coluna aberta.

### `debt.changed`

```json
{
  "type": "debt.changed",
  "external_id": "div-1",
  "payload": {
    "person_external_id": "loc-123",
    "faixa": "atraso",
    "amount_cents": 89000,
    "days_late": 12
  }
}
```

`faixa`: `em_dia` | `atraso` | `negociando` | `promessa` | `recuperou` | `perdeu`.

## Eventos que o CRM MANDA

POST no webhook do parceiro. Header `X-Moope-Signature: sha256=<hex>` do body UTF-8, com o segredo de saída.

```json
{
  "type": "conversation.opened",
  "occurred_at": "2026-08-30T14:00:00.000Z",
  "organization_id": "…",
  "moope_external_id": "loc-123",
  "entity_kind": "conversation",
  "entity_id": "…",
  "payload": { "contact_id": "…" }
}
```

| type | quando |
|------|--------|
| `conversation.opened` | primeira mensagem WhatsApp ou importar conversa |
| `lead.stage_changed` | card mudou de coluna |
| `contact.updated` | telefone/nome que o CRM descobriu (quando emitido) |

Se o webhook falhar, a linha fica no `event_log` e o drain tenta de novo.

## Disparo da locadora (um locatário)

O operador clica na locadora (boleto / acesso). A locadora gera o **link**.
O CRM entrega o **texto** no WhatsApp já pareado.

```
POST /api/v1/integrations/moope/send
Authorization: Bearer mop_…
```

```json
{
  "external_id": "9",
  "phone": "+5561999999999",
  "body": "texto curto com o link já gerado",
  "idempotency_key": "fatura:9:token-ou-dia"
}
```

| status | significado |
|--------|-------------|
| 200 | `{ message_id, conversation_id }` — aparece no Inbox. Reenvio da mesma chave: `{ duplicado: true }` |
| 409 `conversation_required` | **não há fio com mensagem** neste chip. Mostre `error.message` ao operador. Não marque enviado. Não reconecte. O primeiro recado é no celular do WhatsApp. |
| 409 `state_conflict` | contato bloqueou / STOP |
| 422 | telefone inválido, ou canal exige modelo e a janela de 24h está fechada |
| 429 | pacing / alcance — `Retry-After`. Não reconecte. |
| 503 | nenhum canal WORKING, ou o envio falhou |

Um POST = um destinatário. Sem array. Não acorda o agente. A locadora **não**
chama o provedor de mensagens — só o CRM.

Canal com risco de ban (QR): **só manda se já existe conversa com mensagem**.
Sem fio: 409, não cria ficha. Canal que exige modelo: `template.name` (SID
aprovado) + `template.values` (`"1"`, `"2"`…). Sem modelo e sem janela: 422.

```json
{
  "external_id": "9",
  "phone": "+5561999999999",
  "template": {
    "name": "HXd98a1057377e2b1723f537b444443986",
    "language": "pt_BR",
    "values": { "1": "04/09/2026 as 15:00", "2": "Trocar oleo do Onix" }
  },
  "idempotency_key": "aviso:9:hoje"
}
```

Catálogo dos modelos já aprovados (corpo + variáveis):
[`templates-twilio-para-zernio.md`](templates-twilio-para-zernio.md).

## Estado do número (a locadora lê antes do lote)

A locadora pergunta **antes** de despejar 200 boletos. O CRM responde se o
chip está aquecendo, quantos cabem hoje e se a janela está aberta. O `/send`
continua sendo o freio — isto só evita a locadora descobrir no 21º 429.

```
GET /api/v1/integrations/moope/channel
Authorization: Bearer mop_…
```

```json
{
  "data": {
    "ready": true,
    "phase": "ready",
    "status": "WORKING",
    "warmup": {
      "skipped": true,
      "age_days": 1400,
      "cap_today": null,
      "sent_today": 12,
      "remaining_today": 488
    },
    "daily_limit": 500,
    "window": {
      "start_hour": 7,
      "end_hour": 22,
      "timezone": "America/Sao_Paulo",
      "allow_sunday": true,
      "open": true
    },
    "proactive_gap_seconds": 5,
    "can_send_now": true,
    "retry_after": null,
    "connected": true,
    "needs_qr": false,
    "can_soft_reconnect": false,
    "pairing_wait_seconds": null
  }
}
```

| `phase` | significado |
|---------|-------------|
| `no_channel` | WhatsApp ainda não pareado. Não manda. |
| `warming` | Chip novo. `warmup.remaining_today` é o teto de hoje (20 no dia 1). O resto espera. |
| `ready` | Já aquecido ou formado. Vale `daily_limit` e o intervalo de 5s. |

`can_send_now: false` + `retry_after` = espera esses segundos (noite, teto ou ritmo).
`pairing_wait_seconds` > 0 = o WhatsApp pediu espera depois da queda. **Não mostre “Parear de novo”** e não chame `POST /channel/reconnect` — QR nessa janela estica a pena (costuma ser 6 horas). `needs_qr` fica falso enquanto essa espera vale.
401 sem chave. Sem cookie.

`POST /send` que toma 463 / tctoken devolve **429** `rate_limited` com a mesma ideia: espere, não reconecte. Não é canal caído.

### Lote (100 boletos no dia 5)

O CRM é o **freio do número**. A locadora é a **fila**. Não invertam.

1. A locadora **não** dispara 100 POSTs juntos. Um worker, um `/send`, espera
   `Retry-After` (ou 5s). Sem isso o CRM devolve 429 e o WAHA nem é chamado.
2. O CRM aplica o pacing **proativo** (piso 5s + jitter, janela 7h–22h,
   warm-up, teto do número). Resposta no Inbox continua em 1,2s.
3. Texto **não pode ser idêntico**. Três aberturas no mínimo
   (“Sua fatura de setembro…”, “O boleto deste mês…”, “Segue o link para
   pagar…”). Mesmo link, frase diferente.
4. Número novo: no máximo o degrau do dia (20 no começo). 100 boletos num
   chip pareado ontem **não cabem** — espalhe em dias ou use Twilio.
5. STOP / bloqueado = 409. Tira da fila. Não insiste.

100 clientes × ~5s ≈ 9 minutos dentro da janela. É o desenho. Rajada de
2 minutos é o que a Meta lê como spam.

Se a ficha da locadora e o fio do WhatsApp forem o **mesmo celular com/sem o nono dígito**, o envio vai no contato que já tem `wa_lid` / `wa_identity`. Não funde cadastro. Sem isso o WAHA marca `sent` no número “certo no papel” e o chip real não recebe.

## Varrer gêmeos (nono dígito)

A locadora chama depois de um lote de cadastros, ou o operador dispara uma vez.

```
POST /api/v1/integrations/moope/reconcile
Authorization: Bearer mop_…
```

Resposta: `{ total, ajustados }`. Cola o id da locadora no contato com LID. Não funde. Não manda mensagem.

## Provisionar tenant (sem colar chave)

A locadora **não** cola `mop_`. O backend dela chama isto **uma vez** (admin da conta). O CRM cria organização isolada, dono (mesmo e-mail), funis Locatários/Cobrança, conexão e devolve a chave.

Não é a chave `mop_`. É o `MOOPE_PROVISION_SECRET` da **instalação** do CRM (env). Sem ele a rota responde 503. Mínimo 16 caracteres.

```
POST /api/v1/integrations/moope/provision
Authorization: Bearer <MOOPE_PROVISION_SECRET>
```

```json
{
  "partner_tenant_id": "9",
  "display_name": "Locadora Norte",
  "owner_email": "dona@locadora.com",
  "owner_password": "senha-escolhida-na-locadora",
  "partner_webhook_url": "https://frota.exemplo/api/crm/events/9",
  "partner_api_url": "https://frota.exemplo"
}
```

| status | significado |
|--------|-------------|
`owner_password` é opcional. Usuário **novo** nasce com ela (ou com a senha inicial se faltar). Conta que já existia **não** é resetada.

| 201 | Tenant novo. `inbound_key` e `outbound_secret` vêm no JSON — gravar já. |
| 200 | Já existia. Sem plaintext, a menos que `rotate_keys: true`. |
| 401 | Segredo de provisionamento errado |
| 503 | Env vazio nesta instalação |

O que **não** nasce sozinho: o WhatsApp. O operador ainda lê o QR em Canais → Conexões. Sem o número, Inbox e funil já servem; disparo não sai.

Reenvio com o mesmo `partner_tenant_id` não cria segunda organização.

## O que a locadora chama (resumo)

| Quando | Endpoint | Efeito |
|--------|----------|--------|
| Admin liga a integração | `POST /provision` | Tenant + chave; locadora grava, não cola |
| Cadastrou / editou locatário | `POST /events` `person.upserted` | Contato no CRM (ou cola no fio WhatsApp) |
| Antes do lote | `GET /channel` | Aquecendo? Quantos cabem hoje? Pode mandar agora? |
| Quer mandar texto | `POST /send` | QR: só com fio (409 senão). API de mensagens: `template` + variáveis |
| Ajustar fichas já importadas | `POST /reconcile` | Só identidade; sem mensagem |

## O CRM lê a locadora (leva 2)

O CRM chama a locadora. Não é o JWT do operador. Não é `mop_` na query.
A credencial é o **segredo de saída** da conexão (o mesmo HMAC da leva 1).

```
GET {URL_DA_API}/api/crm/locatario?external_id=…
GET {URL_DA_API}/api/crm/locatario?phone=+5511…
GET {URL_DA_API}/api/crm/locatario?cpf=11ou14digitos
GET {URL_DA_API}/api/crm/locatario/:id/retrato
GET {URL_DA_API}/api/crm/locatario/:id/locacoes
GET {URL_DA_API}/api/crm/locatario/:id/financeiro
GET {URL_DA_API}/api/crm/locatario/:id/segunda-via
GET {URL_DA_API}/api/crm/oferta?q=&visao=&propulsao=&lugares=
GET {URL_DA_API}/api/crm/disponibilidade?inicio=&fim=&q=&categoria=&unidade=
GET {URL_DA_API}/api/crm/cotacao?inicio=&fim=&q=&tipo_km=&placa=
GET {URL_DA_API}/api/crm/locatario/:id/manutencao
GET {URL_DA_API}/api/crm/locatario/:id/multas
GET {URL_DA_API}/api/crm/locatario/:id/sinistros
GET {URL_DA_API}/api/crm/locatario/:id/vistoria
GET {URL_DA_API}/api/crm/locatario/:id/documentos
GET {URL_DA_API}/api/crm/unidades
X-Moope-Signature: sha256=<hmac de "GET\n" + path + query>
```

Bridge v1 é **somente GET**. Sem baixa, sem alterar contrato, sem bloquear veículo.
Identidade: vínculo persistido → telefone → identificador explícito → CPF/CNPJ.
Nome sozinho não identifica. 409 = ambíguo; falha fechada.
Disponibilidade exige período. `q` é o nome do carro que o cliente citou. Sem `q`, a gestão não sabe qual veículo. Cotação exige carro, retirada e devolução. O Frotas devolve diárias, o valor de cada dia conforme a vigência da tabela e o total do mesmo motor do balcão. Pix e desconto só saem se aquela locadora ligou a regra em Empresa › Integração CRM; o padrão é desligado, e outra locadora não herda percentual. Pix e desconto saem em campos separados; o CRM não empilha e não recalcula. Sem o campo, ninguém inventa 5%, 10% nem 7 diárias. Sem tipo de km e com mais de um plano, a resposta traz `escolher=true` e a lista; ninguém escolhe em silêncio. Sem o pacote, o CRM falha fechado. A resposta traz `situacao` (`disponivel` ou `indisponivel`) e, se indisponível, `alternativas`. Se o carro está alocado, `volta_em` (`AAAA-MM-DD`) é o dia em que ele volta; sem esse campo o CRM não inventa a data. A oferta traz `valor_diario`, `valor_semanal` e `valor_mensal`; campo vazio não vira número. Cada item pode trazer `lugares` (inteiro de 1 a 20) e, se alugado, `volta_em`. `?lugares=5` pede carro para 5 pessoas. Sem `lugares` na ficha o CRM não afirma que cabe. Valor FIPE e valor de compra não seguem para o cliente. Status genérico da frota não vira “disponível”.
Segunda via devolve link já existente — não emite cobrança.
Mock oficial do contrato: `lib/moope/mock-gestao.ts`. Contrato E2E ≠ Gestão real.

`URL_DA_API` é o campo **URL da API da locadora** na Integração MOOPE; se vazio, a origem do webhook.

| status | significado |
|--------|-------------|
| 200 lookup | `{ locatario_id, nome, contrato_status }` — campos que já existem |
| 404 | não é cliente. Não criar locatário. |
| 409 | dois cadastros. Não chutar. |
| 401 | sem credencial / HMAC inválido |
| 5xx | CRM devolve “locadora indisponível” e passa para humano |

Retrato: nome, telefone, e-mail, contrato ativo (placa/título), faixa + `amount_cents` + `days_late`, `portal_url` / `boleto_url` / `invoice_url` **se já existirem**. Sem POST Asaas. Sem marcar pago. Sem Twilio.

Estas rotas ainda nascem no repo da locadora. Sem elas o CRM falha fechado e o inbox humano segue igual.

## Leitura (o parceiro vê, não mexe)

O jeito de conectar o Facejus ou outro sistema é um **token de API**, em **Tokens de API**:

- vários, um por sistema
- nome (ex.: Facejus)
- validade em data, ou sem data até revogar
- revogar um não derruba os outros
- o texto da chave aparece uma vez

Na criação, marque **Ler agenda, funil e indicadores**. O token nasce `dsk_…`. Header `Authorization: Bearer`. Não pede e-mail nem CPF. A organização sai do token.

A chave `mop_` desta integração também lê, para quem já a colou. Ela continua sendo a chave de abrir o CRM, mandar cadastro e disparar WhatsApp.

| GET | o que volta |
|-----|-------------|
| `/api/v1/integrations/moope/agenda?de=&ate=` | compromissos do escritório. Sem `de`/`ate`: hoje e amanhã. Máximo 62 dias. |
| `/api/v1/integrations/moope/acoes?visao=hoje\|proximos\|atrasados` | obrigações comerciais do escritório |
| `/api/v1/integrations/moope/pulso?periodo=7d\|30d\|hoje` | indicadores do escritório |
| `/api/v1/integrations/moope/leads?limit=20&status=all\|open\|won\|lost&contact_external_id=` | últimos negócios. Não move |
| `/api/v1/integrations/moope/funil` | etapas, abertos, valor, ganhos e perdidos. Não move |

401 token desconhecido, revogado ou vencido. 403 token sem a permissão de ler. 422 consulta mal formada. Estas rotas não criam, não alteram e não apagam.

## Quadro do funil (o parceiro mexe na mesma linha)

A lista e o quadro usam a permissão de ler. Arrastar, ganhar, perder, editar e marcar o próximo passo exigem também **Mexer no funil** (`integrations:write`). A chave `mop_` não mexe. Cada mudança grava a timeline do negócio e o audit, e a tela do CRM lê a mesma linha — não há sincronização depois.

| | |
|---|---|
| GET `/api/v1/integrations/moope/funil/quadros` | nome dos funis |
| GET `.../funil/quadros/{id}` | etapas e cards, na ordem do quadro |
| POST `.../cards/{leadId}/mover` | `{ stage_id, expected_updated_at, position_in_stage? }` |
| POST `.../cards/{leadId}/ganhar` | fecha como ganho |
| POST `.../cards/{leadId}/perder` | `{ lost_reason }` |
| POST `.../cards/{leadId}/proximo-passo` | `{ text, due_at? }` |
| PATCH `.../cards/{leadId}` | `{ expected_updated_at, title?, value_cents?, temperature? }` |
| GET `.../cards/{leadId}/historico` | timeline, sem id de usuário |

`position_in_stage` é o meio entre o card de cima e o de baixo. Sem ela, o card vai para o fim da etapa. 409 pede para recarregar o quadro. 403 neste grupo é token sem a permissão de mexer.

## O que não fazer

- Iframe do CRM dentro do outro sistema (cookie, CSP, marca).
- API key na query string.
- Segundo canal WhatsApp no mesmo número (já quebra sessão).
- Criar usuário no CRM pelo launch (conta órfã em self-host é buraco).
- SSO SAML/OIDC nesta leva — o launch de 90s resolve o clique no menu.

## Aceite

1. Clique no menu do parceiro abre o CRM logado (mesmo e-mail, membro).
2. Locatário/cliente novo no parceiro aparece em Contatos.
3. Atraso/processo mexe no card do funil certo.

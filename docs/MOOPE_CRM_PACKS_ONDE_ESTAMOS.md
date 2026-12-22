# MOOPE CRM — Onde estamos e para onde vamos

Estudo de produto. Medido contra o código em 2026-09-14.
Não é roadmap de “V2”. É o mapa do motor que já existe e do que falta
para o leigo sentir: *mudei o modelo do meu negócio e comecei a trabalhar*.

---

## A tese

O mercado de CRM + WhatsApp + IA vende **ferramenta**.
O diferencial possível daqui é **empresa pronta**:

> Escolhi meu tipo de negócio → um clique instala funil, assistentes,
> respostas, campanhas e automações → conectei o WhatsApp → subi meus
> PDFs → publiquei → comecei a atender. Depois só afino.

Kommo, Bitrix e similares pedem que o dono monte isso. Nós já temos o
motor que copia configuração versionada para o tenant. O que faltava
era a porta (Modelos prontos como loja) e mais Packs no catálogo.

---

## Onde estamos (CONFIRMADO)

### Três camadas — não confundir

| Camada | O que é | O que instala de verdade | Quem vê |
|---|---|---|---|
| **Pacote de funil** (`lib/onboarding/pacotes-de-funil.ts`) | Só nomes de etapas | Quadro do Kanban | Onboarding, quando a IA falha |
| **Ready Model** (`lib/ready-models/`) | Funil + campos + vocabulário + 1 follow-up | Quadro e ficha do lead | Wizard “tipo de negócio” |
| **Business Pack** (`lib/business-packs/`) | Ready Model **+** 6 assistentes + coleções + respostas + campanhas + automações (nascem desligadas) + test-drive + regra de voz | Operação inteira | Modelos prontos, Meu Negócio, onboarding com card de Pack |

`saas` e `clinica` **já existem** na camada 1 (e `saas`/`clinica` são
*alias* da camada 2 para `comercial` e `servicos`). **Não** eram Pack.
Por isso o dono via “Vendas SaaS” no funil e achava que o modelo de
negócio estava ativo — era só o quadro.

### Packs que já operam no motor

| Pack | ID | Pronto para uso interno |
|---|---|---|
| Locadora de veículos | `locadora_veiculos@1.0` | SIM (Bridge Gestão = contrato/mock; produção real não validada) |
| Escritório de advocacia | `escritorio_advocacia@1.0` | SIM (coleções vazias; não inventa andamento/honorário) |

Mesmo instalador. Runtime **não** lê `if (locadora)` nem `if (advocacia)`.

### O produto em volta já está grande

Inbox WhatsApp, CRM/Kanban, Agenda, Campanhas (incl. Premium),
Automação, AI_MODE, Human Takeover, Assistentes, Knowledge/RAG,
Vision, MCP/tools, Design System, Autoteste (`pnpm product:self-test`).

Não falta motor novo. Falta **catálogo de Packs** e **jornada do leigo
depois de ativar**.

### O buraco que o usuário sentiu

Modelos prontos mostrava descritivo da Locadora, o botão ficava no
fim da página, e o funil exibido era o da empresa (ex.: Vendas SaaS),
não o do Pack. Isso foi corrigido: a tela passou a ser loja com
**Ativar modelo** no card.

Ainda falta, depois de ativar: publicar assistentes, conectar
WhatsApp, encher Knowledge, ligar 1 automação — um checklist na
mesma tela.

---

## Para onde vamos (sem inventar fase)

Ordem que muda o produto de verdade:

1. **Loja de Packs usável** — feito (cards + um clique).
2. **Catálogo com os nichos que o comercial já vende** — SaaS,
   comercial geral, clínica médica, clínica odontológica. Entram
   nesta entrega, no mesmo motor.
3. **Checklist pós-ativar** (próximo ajuste de UX, não Pack novo):
   WhatsApp → Knowledge → Publicar → Ligar 1 automação.
4. **Uso real** de Locadora e Advocacia (+ os novos) e correção
   só do que o cliente bater.
5. **Troca limpa de Pack** (hoje instalar outro não apaga o
   conjunto anterior).
6. **Bridge real** só na Locadora, quando a Gestão responder.

Não abrir: Knowledge 3, CRM 2, novo RAG, novo MCP, Pack “V2”.

---

## Como um Pack novo nasce (receita — já dá para implantar)

Não se cria tela, worker nem `if (clinica)` no runtime.

1. **Definition** em `lib/business-packs/modelos/<id>.ts`
   — funil, 6 especialidades (`recepcao` default), coleções vazias,
   respostas, campanhas, automações desligadas, `ai_mode_default: copilot`,
   voz com o que **não** pode inventar.
2. **ID** em `BUSINESS_PACK_IDS` (`lib/business-packs/tipos.ts`).
3. **Catálogo** em `lib/business-packs/catalogo.ts`.
4. **Ready Model de base** (já existe):
   - SaaS e comercial geral → `comercial`
   - clínicas → `servicos`
   O Pack **sobrescreve o funil** (`pipelineOverride`). Por isso
   “Vendas SaaS” e “Agendamentos” deixam de ser só pacote de onboarding
   e viram operação.
5. Test-drive e textos em `test-drive.ts` / `apresentacao.ts` —
   mapa por `pack_id`, não `if` no agent-engine.
6. Teste unitário do definition (6 assistentes, funil, não inventa X).
7. Aparece sozinho em Modelos prontos e Meu Negócio (leem o catálogo).

O que o Pack **não** faz:

- não muda o menu
- não cria role “dentista” / “médico”
- não dispara WhatsApp
- não semeia protocolo clínico nem tabela de preço da internet
- não emite laudo, receita ou diagnóstico

---

## Os quatro Packs desta expansão

### 1. Vendas de SaaS — `vendas_saas@1.0`

Base: Ready Model `comercial` + funil que o onboarding já chamava
“Vendas SaaS”, agora com 8 etapas de operação.

Assistentes: recepção, comercial/demo, onboarding do cliente,
sucesso/suporte, financeiro, relacionamento.

Não inventa preço, SLA, prazo de implantação nem “o sistema faz X”
sem Knowledge da empresa.

### 2. Comercial geral — `comercial_geral@1.0`

Base: Ready Model `comercial`. Serve loja, distribuição, B2B
genérico — o “eu vendo alguma coisa”.

Assistentes: recepção, vendas, atendimento ao cliente,
estoque/pedido (só com fonte), financeiro, relacionamento.

Não inventa preço, estoque nem prazo de entrega.

### 3. Clínica médica — `clinica_medica@1.0`

Base: Ready Model `servicos` + funil de agendamento (o pacote
`clinica` do onboarding).

Assistentes: recepção/triagem, novos pacientes, atendimento
administrativo, documentos/exames (checklist cadastrado),
financeiro/convênio, relacionamento/retorno.

**Regra clínica (igual à jurídica do escritório):**
não inventa diagnóstico, prescrição, conduta, resultado de exame
nem “o médico disse”. Pergunta clínica → humano.

### 4. Clínica odontológica — `clinica_odontologica@1.0`

Mesmo motor. Funil próprio (avaliação → orçamento → tratamento).
Não inventa plano de tratamento, valor de procedimento sem tabela
cadastrada, nem conduta clínica.

---

## O que cada Pack entrega no dia 1 vs o que o dono ainda faz

| Ao ativar | O dono ainda precisa |
|---|---|
| 6 assistentes (copilot, não autonomous) | Publicar cada um |
| Funil com as palavras do nicho | Mover leads de verdade |
| Coleções vazias certas | Subir PDF/manual da empresa |
| Respostas e campanhas editáveis | Ligar e disparar se quiser |
| Automações **desligadas** | Ligar uma a uma |
| Test-drive sem WhatsApp | Conectar o número |

Pack vazio de Knowledge **não** é Pack fraco — é Pack honesto.
Inventar protocolo médico ou tabela de SaaS seria o opposite
de diferencial: vira risco.

---

## Prontidão

| | Locadora | Advocacia | SaaS | Comercial | Médica | Odonto |
|---|---|---|---|---|---|---|
| Motor | SIM | SIM | SIM | SIM | SIM | SIM |
| Uso interno | SIM | SIM | SIM | SIM | SIM | SIM |
| Piloto com cliente | SIM* | SIM* | SIM* | SIM* | SIM* | SIM* |
| Integração de gestão | PARCIAL | NÃO | NÃO | NÃO | NÃO | NÃO |

\*Piloto = ativou, encheu Knowledge próprio, publicou, WhatsApp no ar.
Sem isso é demo.

---

## Residuos (não mascarar)

- Troca de Pack ainda funde artefatos; não é “apaguei a locadora”.
- Gestão real da Locadora não validada.
- Knowledge/Vision no autoteste: SKIPPED sem tenant vivo / credencial.
- Checklist pós-ativar ainda não é um card único na loja.
- Imobiliária, curso/infoproduto e loja de rua têm **pacote de funil**
  e Ready Model, ainda não Pack completo. Só abrir quando um piloto
  real pedir — o motor já aceita.

---

## Veredito

MOOPE CRM já é CRM + WhatsApp + IA. O destaque de mercado não é
mais feature: é **Pack = negócio pronto**, no mesmo motor, sem
código de nicho no runtime.

Locadora e Advocacia provaram o motor.
SaaS, comercial, clínica médica e odontologia passam a ser Packs
instaláveis — configuração, não produto novo.

Ativar em **Modelos prontos** (cards no topo) ou no onboarding.

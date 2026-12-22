# MOOPE CRM — Packs: onde estamos e para onde vamos

Estudo de produto. **CONFIRMADO** = medido no código desta árvore (2026-09-14).
**INFERIDO** = direção de produto, ainda não implementada.

Não é Pack V2 nem motor novo. É o mapa para o leigo escolher o negócio
e a operação nascer pronta — e para os quatro Packs seguintes caberem
no instalador que já existe.

---

## 1. A tese

O mercado de CRM + WhatsApp + IA vende **ferramenta** (inbox, funil, bot).
O diferencial que o MOOPE pode sustentar é outro:

> Escolhi o modelo do meu negócio → em minutos tenho funil, assistentes,
> respostas, campanhas e automações. Liguei o WhatsApp, subi meus arquivos,
> publiquei. Comecei a atender. Depois só afino.

Isso é **empresa pronta**, não chatbot. A visão do produto já aponta
multi-nicho (`VISION.md`): o mesmo core serve locadora, escritório, clínica,
SaaS — o vocabulário e o Pack mudam; o runtime não.

---

## 2. Onde estamos (CONFIRMADO)

### 2.1 O que o produto já opera

- Inbox / WhatsApp real, CRM/Kanban, Agenda, Campanhas, Automação
- AI_MODE, Human Takeover, Assistentes, Knowledge/RAG, Vision
- MCP/tools, Ready Models, Business Packs versionados
- Pack Locadora v1 e Pack Escritório de Advocacia v1
- Bridge Gestão → CRM em leitura (contrato + mock; Gestão real ainda não validada)
- Autoteste do produto (`pnpm product:self-test`) — PARTIAL
- Loja em **Modelos prontos**: cards lado a lado + **Ativar modelo** no topo
  (não é mais só descritivo)

### 2.2 Dois andares — não misturar

| Andar | O que é | O que instala | Quem vê |
|---|---|---|---|
| **Ready Model** | Funil + campos + vocabulário fino | Quadro e tags | Onboarding (“Locação / Comercial / Serviços…”) |
| **Business Pack** | Ready Model **+** 6 assistentes + coleções + respostas + campanhas + automações | Operação inteira | Modelos prontos / Meu Negócio |

Ready Model **não** é Pack. Quem ativa “Comercial” no onboarding ganha um
funil. Quem ativa um Pack ganha a empresa.

Aliases já existentes no Ready Model (`lib/ready-models/catalogo.ts`):

| Alias | Cai em | Implicação |
|---|---|---|
| `saas`, `loja`, `curso` | `comercial` | Vendas SaaS **já tem funil base** |
| `clinica` | `servicos` | Clínica **já tem funil de orçamento/execução** |
| `imobiliaria` | `locacao` | Imóveis já entram no andar fino de locação |

Os quatro Packs pedidos **não precisam de Ready Model novo**. Precisam de
**definition de Pack** em cima desses andares.

### 2.3 Packs completos hoje

| ID | Label | Ready Model | Assistentes | Funil |
|---|---|---|---|---|
| `locadora_veiculos@1.0` | Locadora de veículos | `locacao` / `veiculos` | 6 | COMERCIAL — LOCADORA (8) |
| `escritorio_advocacia@1.0` | Escritório de advocacia | `advocacia` | 6 | COMERCIAL — ESCRITÓRIO (8) |

Os dois usam o **mesmo** instalador (`aplicarBusinessPack`). O runtime
**não** lê `if (locadora)` nem `if (advocacia)`.

### 2.4 O que o leigo ainda não consegue (buraco real)

Depois de ativar, a operação **ainda não está “pronta para trabalhar”**:

1. Assistentes nascem prontos, mas **sem publicar não atendem**.
2. Sem **WhatsApp conectado**, é só CRM.
3. Coleções de Knowledge vêm **vazias** (certo — não semear legislação/protocolo
   da internet). Sem um “solte o PDF aqui”, o assistente parece burro.
4. Automações nascem **desligadas** (certo). Falta o próximo clique óbvio.
5. Trocar de Pack **não apaga** o conjunto antigo — ainda não é “mudei de negócio”.
6. Só **2** Packs completos na loja.
7. O menu **não muda** de propósito: o Pack organiza o que já existe.

### 2.5 O que NÃO falta

Novo RAG. Novo MCP. CRM 2. Worker novo. Refresh visual. Segunda integração
MOOPE. `if (clinica)` no runtime.

O motor aguenta. Falta **dado de Pack** + **jornada do leigo**.

---

## 3. Para onde vamos

Três horizontes. Não são “fases de plataforma”. São portas de uso.

### Horizonte A — o leigo termina a instalação (já, sem Pack novo)

Na mesma tela de Modelos prontos, depois de ativar, um checklist de 4 itens:

1. Conectar WhatsApp
2. Soltar o material da empresa nas pastas
3. Publicar os assistentes
4. Ligar **uma** automação (quando o texto estiver certo)

Isso transforma “pack instalado” em “comecei a trabalhar”.

### Horizonte B — quatro Packs no mesmo motor (este estudo especifica)

| Pack | ID | Ready Model já existente |
|---|---|---|
| Vendas SaaS | `vendas_saas@1.0` | `comercial` (alias `saas`) |
| Comercial geral | `comercial_geral@1.0` | `comercial` |
| Clínica médica | `clinica_medica@1.0` | `servicos` (alias `clinica`) |
| Clínica odontológica | `clinica_odontologica@1.0` | `servicos` |

Cada um é **um arquivo de definition** + uma linha no catálogo.
A loja (`montarLojaDePacks`) lista sozinha.

### Horizonte C — uso real, não catálogo

Locadora e Advocacia em cliente real. Os quatro novos só depois que a
loja + checklist do A estiverem usáveis. Pack oco é pior que Pack
inexistente.

Troca limpa de modelo (“era locadora, virei clínica”) é residual: o
instalador de hoje **funde** artefatos; não substitui.

---

## 4. Como um Pack novo nasce (receita CONFIRMADA)

Não se cria feature. Copia-se o padrão de
`lib/business-packs/modelos/escritorio-advocacia.ts`.

1. Criar `lib/business-packs/modelos/<slug>.ts` com `BusinessPackDefinition`.
2. Acrescentar o id em `BUSINESS_PACK_IDS` (`lib/business-packs/tipos.ts`).
3. Registrar em `lib/business-packs/catalogo.ts` (`POR_ID` + `catalogoDePacks`).
4. Textos de especialidade em `apresentacao.ts` **só se** o texto padrão
   da locadora não servir. Sem `if` no runtime de atendimento.
5. Teste: `tests/unit/business-pack-<slug>.test.ts` (6 assistentes, funil,
   automações off, idempotência, não inventa o que for sensível).
6. E2E: tenant existente ativa pelo card da loja (`usar-modelo-<id>`).
7. Fragmento em `.changes/` (`capacidade_nova`).
8. **Não** criar menu novo. **Não** criar role nova. **Não** semear
   conteúdo jurídico/clínico da internet.

AI_MODE default: `copilot` (nunca `autonomous`).
Automações: todas `desligadas` ao nascer.
Publicação de assistente: explícita, como hoje.

Um Pack cabe em **um PR**. Quatro Packs cabem em **um PR** se as
definitions estiverem fechadas neste estudo — o instalador já é genérico.

---

## 5. Os quatro Packs — especificação para implementar já

Regra comum a todos:

- 6 especialidades; `recepcao` é a cara da conversa (`is_default`)
- 5 coleções **vazias**
- 7–8 respostas rápidas editáveis
- 7 campanhas editáveis, sem disparo
- 8 automações desligadas
- sem tool de Gestão (não inventar bridge clínica/SaaS)
- Human Takeover intacto
- preço, prazo, diagnóstico, prescrição, exame, “o plano inclui X”
  **só com fonte** (Knowledge ou dado do CRM). Sem fonte: perguntar
  ou encaminhar para humano.

### 5.1 Vendas SaaS — `vendas_saas@1.0`

**Card:** “Organize captação, demonstração, proposta, onboarding e
expansão de clientes de software.”

**Funil — COMERCIAL — SAAS**

1. Novo lead  
2. Qualificado  
3. Demo agendada  
4. Trial / piloto  
5. Proposta enviada  
6. Em negociação  
7. Fechado  
8. Não fechou  

**Vocabulário:** lead = Lead · deal = Conta · won = Fechado · lost = Não fechou  

**Assistentes**

| key | Nome | Função |
|---|---|---|
| recepcao | Atendimento comercial | Recebe, entende o produto de interesse, coleta empresa e cargo |
| comercial | Pré-vendas | Qualifica (dor, tamanho, urgência), agenda demo |
| atendimento | Sucesso do cliente | Onboarding administrativo, dúvidas de uso **só com material da empresa** |
| documentos | Proposta e contrato | Pede dados para proposta; não inventa cláusula nem preço |
| financeiro | Cobrança e planos | Plano, vencimento e 2ª via **só com fonte** |
| relacionamento | Expansão e retorno | Follow-up, NPS, reativação de trial |

**Coleções:** Atendimento SaaS · Produto e planos · Onboarding · Comercial e preços · Relacionamento  

**Não inventar:** preço de plano, SLA, limite de usuários, data de release,
“o sistema já faz X” sem Knowledge.

**Intents sensíveis:** preco, sla, integracao_inexistente → humano se não houver fonte.

**Ready model:** `comercial`.

### 5.2 Comercial geral — `comercial_geral@1.0`

**Card:** “Venda pelo WhatsApp com funil, follow-up e time comercial prontos.”

**Funil — VENDAS**

1. Novo lead  
2. Qualificação  
3. Proposta  
4. Negociação  
5. Fechamento  
6. Não fechou  

(Seis etapas — é o Ready Model `comercial` sem enfeite de trial/demo.)

**Vocabulário:** lead = Lead · deal = Negócio · won = Fechamento · lost = Não fechou  

**Assistentes**

| key | Nome | Função |
|---|---|---|
| recepcao | Recepção comercial | Cumprimenta, entende o que a pessoa quer |
| comercial | Vendas | Qualifica produto/serviço, origem, orçamento informado |
| atendimento | Pedidos e andamento | Status do pedido **só se o CRM/fonte tiver** |
| documentos | Proposta | Envia/explica proposta cadastrada; não inventa desconto |
| financeiro | Cobrança | Boleto/PIX/link **só oficiais** |
| relacionamento | Pós-venda | Follow-up, recompra, satisfação |

**Coleções:** Atendimento · Produtos e serviços · Propostas e condições · Cobrança · Relacionamento  

**Não inventar:** preço, estoque, prazo de entrega, “tem desconto de X%”.

**Ready model:** `comercial`.

Diferença SaaS × Comercial: SaaS tem demo/trial e CS; Comercial tem
pedido/proposta clássica. São dois cards. O runtime continua o mesmo.

### 5.3 Clínica médica — `clinica_medica@1.0`

**Card:** “Organize novos pacientes, agenda, documentos, retorno e financeiro
administrativo da clínica.”

**Funil — AGENDA — CLÍNICA**

1. Novo contato  
2. Triagem  
3. Convênio / particular  
4. Consulta agendada  
5. Compareceu  
6. Retorno  
7. Em acompanhamento  
8. Não agendou  

**Vocabulário:** lead = Paciente · deal = Consulta · won = Compareceu · lost = Não agendou  

**Assistentes**

| key | Nome | Função |
|---|---|---|
| recepcao | Recepção da clínica | Recebe, identifica se é paciente ou novo, coleta nome e motivo **administrativo** |
| comercial | Novos pacientes | Primeira consulta, convênio vs particular, agenda |
| atendimento | Atendimento ao paciente | Remarcar, caminho, documentos, o que levar — **sem orientação clínica** |
| documentos | Documentos e convênio | Carteirinha, pedido, exame **já realizado** (referência). Não interpreta exame |
| financeiro | Financeiro da clínica | Valor de consulta/procedimento **só com tabela da clínica** |
| relacionamento | Retorno e campanha | Lembrete de retorno, satisfação, reativação |

**Coleções:** Recepção · Especialidades e equipe · Documentos e convênios · Valores administrativos · Relacionamento  

**Regra clínica (igual à jurídica do Pack Advocacia):**

Assistentes **não** inventam diagnóstico, prescrição, dosagem, resultado
de exame, “é gravidade”, “pode tomar X”, nem substituem o médico.
Pergunta clínica → encaminha para a equipe.
Knowledge só explica material **da própria clínica** e cita a fonte.

**Ready model:** `servicos`.

### 5.4 Clínica odontológica — `clinica_odontologica@1.0`

**Card:** “Organize avaliação, orçamento, agendamento, retorno e
relacionamento do consultório.”

**Funil — AGENDA — ODONTO**

1. Novo contato  
2. Avaliação  
3. Orçamento  
4. Aprovado  
5. Em tratamento  
6. Retorno / manutenção  
7. Alta  
8. Não fechou  

**Vocabulário:** lead = Paciente · deal = Tratamento · won = Alta · lost = Não fechou  

**Assistentes**

| key | Nome | Função |
|---|---|---|
| recepcao | Recepção do consultório | Recebe, dor vs avaliação, convênio vs particular |
| comercial | Avaliação e orçamento | Agenda avaliação; orçamento **só com valor cadastrado** |
| atendimento | Em tratamento | Remarcar, o que levar, horário — sem conduta clínica |
| documentos | Documentos e convênio | Pedidos e carteirinha; não interpreta radiografia |
| financeiro | Financeiro do consultório | Parcelas e valores **só com fonte** |
| relacionamento | Retorno e manutenção | Lembrete de limpeza/retorno, satisfação |

**Coleções:** Recepção · Tratamentos e especialidades · Documentos e convênios · Valores e orçamento · Relacionamento  

**Mesma regra clínica** da médica. Não inventar conduta, “precisa de canal”,
“é para extrair”, prazo de tratamento ou valor de procedimento sem tabela.

**Ready model:** `servicos`.

Médica e odontológica **não** compartilham um `if (clinica)`. São duas
definitions. O que compartilham é o **padrão de voz** (não inventar
clínica) e o Ready Model `servicos`.

---

## 6. Automações e campanhas (os quatro Packs)

Todas nascem desligadas. Motor existente. Sem aconselhamento clínico
ou jurídico automático.

**Automações (modelo):**

1. Novo lead sem resposta humana  
2. Follow-up após proposta / orçamento / consulta  
3. Lembrete de demo / consulta / avaliação  
4. Documento ou dado pendente  
5. Retorno agendado  
6. Reativação de contato  
7. Pesquisa de satisfação  
8. Trial/tratamento parado (SaaS: trial sem login informado; odonto: orçamento sem resposta)

Ação típica: tag + follow-up de texto **editável**. Sem disparo externo
no activate.

**Campanhas (editáveis, sem disparo):**

- Novidade da empresa  
- Reativar contato  
- Atualização cadastral  
- Informativo  
- Satisfação  
- Convite (demo / consulta / avaliação)  
- Comunicado  

---

## 7. Ordem de implantação (quando for a hora)

Não abrir quatro frentes de motor. Abrir **um** PR de definitions.

1. Checklist pós-ativar na loja (Horizonte A) — sem isso, Pack novo
   aumenta o catálogo e o abandono.
2. `comercial_geral` — o mais genérico; prova o card “Vendas”.
3. `vendas_saas` — varia o comercial (demo/trial/CS).
4. `clinica_medica` e `clinica_odontologica` juntos — compartilham a
   voz clínica; dois cards na loja.

Teste padrão do self-test: **um Pack por tenant**. Não instalar dois
no mesmo tenant.

Pilotos: Locadora e Advocacia primeiro. Clínica só com profissional
na sala — o Pack organiza atendimento; **não** é prontuário nem
software de gestão clínica.

---

## 8. O que o Pack nunca é

- Prontuário eletrônico, pep, CID automático, prescrição digital
- ERP / gestão financeira com baixa
- Site da empresa
- Menu exclusivo por nicho
- Role técnica “dentista” / “médico” / “closer”
- Conteúdo clínico ou jurídico baixado da internet

O Pack **organiza** o CRM + WhatsApp + IA. A clínica e o escritório
continuam donos do ato profissional.

---

## 9. Como medimos que deu certo

Um leigo, conta admin, empresa vazia:

1. Abre Modelos prontos  
2. Vê os cards (hoje 2; depois 6)  
3. Clica **Ativar modelo** sem rolar um tratado  
4. Vê ATIVO  
5. Conecta WhatsApp pelo checklist  
6. Sobe um PDF na pasta certa  
7. Publica o assistente principal  
8. Testa sem WhatsApp (test-drive)  
9. Pergunta sensível (preço / diagnóstico / andamento) **não é inventada**

Se o passo 3 falha, o restante não importa — foi o bug da vitrine.

---

## 10. Resíduos

- Gestão real da Locadora ainda não validada em produção  
- Knowledge/Vision no self-test: SKIPPED sem tenant vivo / credencial  
- Troca limpa de Pack (desinstalar o anterior) não existe  
- Ready Models `comercial` e `servicos` já cobrem o andar fino;
  os Packs acima ainda **não** estão no catálogo  
- Imobiliária, infoproduto, e-commerce: cabem no mesmo motor depois;
  **não** entram neste estudo como Pack  

---

## Veredito deste estudo

MOTOR DE PACK REUTILIZÁVEL: **SIM** (Locadora e Advocacia no mesmo instalador)  
LOJA COM ATIVAR NO TOPO: **SIM** (Modelos prontos, 2026-09-14)  
JORNADA PÓS-ATIVAR (checklist): **NÃO**  
PACK VENDAS SAAS: **NÃO** (Ready Model `comercial` / alias `saas` já existe)  
PACK COMERCIAL GERAL: **NÃO** (mesmo Ready Model)  
PACK CLÍNICA MÉDICA: **NÃO** (Ready Model `servicos` / alias `clinica` já existe)  
PACK CLÍNICA ODONTOLÓGICA: **NÃO** (mesmo Ready Model)  

DÁ PARA IMPLEMENTAR OS QUATRO SEM MOTOR NOVO: **SIM**  
PRONTO PARA VIRAR DESTAQUE DE MERCADO: **ainda não** — falta o leigo
terminar a instalação e os Packs saírem do papel com a mesma qualidade
da Locadora e da Advocacia.

Quando for implementar: um arquivo por Pack, uma linha no catálogo,
testes no padrão `business-pack-advocacia.test.ts`. Sem `if (saas)`.
Sem `if (clinica)`. Sem conteúdo clínico inventado.

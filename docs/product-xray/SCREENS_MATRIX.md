# Matriz de telas

Notas 0–10 são julgamento de UX observado nas capturas e no uso das specs Mercado Forte — **não** é redesign. “Feature escondida” = capacidade real que a tela não anuncia.

| Tela | UX | Clareza | Excesso | Descoberta | Densidade | Mobile | Feature escondida | Ação principal clara? | Problema principal | Recomendação |
|---|---|---|---|---|---|---|---|---|---|---|
| Login | 8 | 9 | 2 | 8 | baixa | 8 | — | sim | — | manter |
| Início | 7 | 8 | 3 | 6 | baixa | 7 | KPIs de supervisão (existem em Desempenho) | sim (atenção do dia) | Depois do setup, a Home é estreita | Dashboard (proposta) |
| Inbox lista | 8 | 8 | 4 | 8 | média | 7 | — | sim | Escopos exigem aprender o vocabulário | manter |
| Inbox conversa | 8 | 7 | 6 | 6 | alta | 6 | Retrato MOOPE compete com cockpit; Copilot vs sugerir | sim (responder) | Painel direito denso | compactar cockpit |
| Funis lista | 8 | 9 | 2 | 8 | baixa | 7 | — | sim | — | manter |
| Quadro Kanban | 8 | 8 | 5 | 7 | alta | 6 | Filtros quente/sem ação pouco óbvios | sim | Muitos estados no card | manter |
| Contatos | 7 | 8 | 3 | 7 | média | 7 | — | sim | Lista fria sem contexto comercial | ok |
| Contato 360 | 8 | 8 | 5 | 7 | média | 7 | Retrato MOOPE | sim | — | manter |
| Agenda | 7 | 7 | 5 | 6 | média | 6 | Obrigações vs grade | parcial | Duas verdades visuais da mesma obrigação | copy que una |
| Campanhas | 8 | 8 | 3 | 8 | média | 6 | Wizard desktop-first | sim | Mobile só consulta bem | ok para piloto |
| Radar | 8 | 8 | 4 | 7 | média | 7 | — | sim | Sobreposição com Início | teaser já liga |
| Desempenho | 8 | 8 | 5 | 7 | média | 7 | Período + abas | sim p/ manager | Agent vê pouco | manter separado da Home |
| Assistentes | 7 | 7 | 4 | 6 | média | 6 | Wizard simples vs avançado | sim | Dois caminhos de criação | manter wizard na frente |
| Automações | 7 | 7 | 5 | 6 | média | 6 | Abas Prontas/Minhas/Avançado | parcial | Nome vs “voltar a falar” | ok |
| Conhecimento | 6 | 7 | 3 | 4 | baixa | 6 | Upload, sources, conversas RAG | parcial (só colar texto) | Esconde o motor real | **Knowledge 2.0** |
| Hub IA | 7 | 8 | 2 | 8 | baixa | 7 | — | sim | Muitas telas avançadas | ESCONDER AVANÇADO no hub |
| Conexões | 7 | 7 | 5 | 6 | média | 6 | QR perigoso se clicado sem querer | sim | Duas abas QR/oficial | manter · não gerar QR no raio-x |
| Integração MOOPE | 7 | 7 | 3 | 6 | baixa | 6 | Tools MCP | sim | Pouco “o que muda no Inbox” | copy de valor |
| Meu Negócio | 7 | 8 | 4 | 7 | média | 7 | Sobrepõe checklist do Início | sim no setup | Depois do setup perde urgência | REDIRECIONAR setup |
| Configurações | 8 | 8 | 3 | 8 | média | 7 | — | sim | — | manter |
| Equipe | 8 | 8 | 3 | 8 | média | 7 | — | sim | — | manter |
| Etapas do funil | 7 | 7 | 5 | 6 | média | 6 | Vocabulário técnico | sim p/ manager | Confunde com Funis | nomes já separam |
| Distribuição | 8 | 8 | 4 | 7 | média | 6 | AI_MODE no meio de rodízio | sim | Dois assuntos numa tela | ok |
| Respostas rápidas | 8 | 8 | 2 | 7 | baixa | 7 | — | sim | — | manter |
| Manual | 8 | 9 | 2 | 7 | baixa | 8 | — | sim | — | manter |
| Memória / Skills / Runs | 6 | 6 | 4 | 4 | média | 5 | Público avançado | não p/ leigo | Jargão | ESCONDER AVANÇADO |
| Billing | 3 | 4 | 1 | 3 | baixa | 4 | Self-host não cobra | não | Stub | REMOVER FUTURAMENTE ou explicar |
| Admin `/admin` | 7 | 7 | 5 | 5 | média | n/a | Fora do tenant | sim p/ platform | — | manter |

## Duplicidades / sobreposições

| Par | Classificação | Por quê |
|---|---|---|
| Copilot × sugerir resposta | UNIFICAR UX | Dois CTAs para o mesmo efeito de texto |
| Agenda × próximas ações | MANTER SEPARADO | Calendário ≠ obrigação; mesma `demandas` |
| Radar × Hoje | MANTER SEPARADO | Lista de risco vs strip pessoal |
| Hub IA × Assistentes | MANTER SEPARADO | Inventário vs objeto |
| Conhecimento × sources avançado | UNIFICAR UX | Cards reais estão colapsados |
| Templates internos × HSM | MANTER SEPARADO | Já desambiguado no menu |
| Métricas × Início | MANTER SEPARADO | Supervisão vs atenção |
| Meu Negócio × checklist Início | REDIRECIONAR | Mesmo setup em dois lugares |
| Configuração de IA espalhada | ESCONDER AVANÇADO | Distribuição + Provedores + Credenciais + agente |
| Billing | REMOVER FUTURAMENTE | Não é o modelo self-host |

## Funções escondidas (alto valor)

1. Upload de PDF de knowledge (API pronta).
2. Indexação de conversas (`usable_for_rag`) e catálogo Nuvemshop.
3. Cards avançados de fonte (reindex, status, erro).
4. Propostas de melhoria da IA (`/app/ai/proposals`).
5. Tools MCP MOOPE além do retrato.
6. Disponibilidade da equipe (`/api/v1/attendants/availability`) — sem widget na Home.
7. “Última campanha” — nem a API de supervisão expõe.

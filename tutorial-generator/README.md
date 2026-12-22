# MOOPE Tutorial Generator

Gerador automático de vídeos (JSON → TTS → gravação → MP4).

## Uso

```bash
cd tutorial-generator
cp .env.example .env   # voz coral; login herda OWNER_EMAIL do .env.local
npm install
npm run auth
npm run tutorial:generate -- 01-conectar-chatgpt
```

Saída: `output/<id>/final.mp4`

Antes de gerar: leia `PREFLIGHT.md`. O CRM grava em `http://localhost:3666` (`pnpm dev` na raiz). Nunca em produção. Um generate por vez.

## Regras de roteiro (obrigatórias)

Sem isso a voz fala de uma tela que ainda não existe — ou no branco.

1. **Fala só com a tela já aberta.** `goto` / `click` com `holdNav` **não tem `narration`**. A frase vem no step seguinte (`highlight`/`show` no destino).
2. **Toda troca de tela tem destino.** `goto` exige `selector` (ou `waitFor`) do landmark já pintado. Sem seletor o gerador recusa o JSON.
3. **Preferir o clique do operador.** Se existe `data-tutorial` no botão/link, use `click` + `holdNav` + `waitFor`. `goto` só quando não há atalho na tela.
4. **Hold até pintar.** O motor congela o último frame e só solta quando o destino tem tamanho e texto. Nunca `page.goto` na gravação (reload = branco).
5. **Voz nunca começa no vazio.** Navegação sem fala roda no fim da frase anterior. Se a tela atrasar, o áudio ganha silêncio — a fala do destino só entra depois que o destino pintou.
6. **Warmup na mesma página da gravação.** Rotas do roteiro abrem antes do `t0` (o começo é cortado). Primeira visita no vídeo já está quente.
7. **QA recusa branco/preto.** Faixa >1,2s quase branca ou preta falha o generate. Não entregar `final.mp4` assim.
8. **Um generate por vez.** Dois `generate.js` brigam pelo mesmo app e geram tela vazia.
9. **Comece no módulo.** `startUrl` + `readySelector` da tela do vídeo.
10. **Não narrar “abrindo X”.** Troca em silêncio → fala o que está na tela.
11. **Uma ideia por step.** Highlight no elemento que a frase descreve.
12. **Sem nome de pessoa.** Na fala: veículo, placa ou “um veículo de exemplo”.
13. **Suporte só no final.** `Se ainda tiver alguma dúvida, entre em contato com o suporte MOOPE.`
14. **Pop-up:** Escape, `waitOverlayGone`, só então falar.
15. **Celular:** `phoneFrame`. Nunca `setViewport`.
16. **PDF / WhatsApp externo:** só highlight. Não abrir aba nova nem modal lento.
17. **Usuário leigo.** Sem frase de efeito. Mostrar criar + salvar, depois um caso com dados reais.
18. **CRM MOOPE.** Citar: automático do sistema ou CRM com o número da locadora. Detalhe = tutorial CRM ou suporte.

### Scripts

| Comando | Função |
|---------|--------|
| `tutorial:tts` | resolve steps + TTS + narration.mp3 |
| `tutorial:record` | grava raw-video.webm |
| `tutorial:compose` | monta final.mp4 + QA |
| `tutorial:generate` | pipeline completo |
| `--force-tts` | regenera todos os áudios |

### TTS

- `TTS_PROVIDER=macos` (teste local, voz Luciana)
- `TTS_PROVIDER=none` (silêncio estimado)
- openai / elevenlabs: estrutura pronta, exige API key

### Zero impacto no usuário MOOPE

Highlight/cursor/pulse só via Playwright na gravação.

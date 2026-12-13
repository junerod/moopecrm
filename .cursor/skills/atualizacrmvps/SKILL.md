---
name: atualizacrmvps
description: >-
  Publica o CRM na VPS sem derrubar o que está no ar durante o build.
  Constrói a versão nova ao lado, troca a pasta e só então reinicia.
  Use quando pedirem /atualizacrmvps, publicar sem derrubar, ou subir a quente.
disable-model-invocation: true
---

# /atualizacrmvps

A versão que atende continua respondendo enquanto a nova é construída.
O serviço só para na troca da pasta, por alguns segundos. Se a nova não
responder 307, a anterior volta.

Não peça confirmação extra. Pare se o pull na VPS não for fast-forward,
ou se a árvore de outra sessão estiver suja com trabalho que não é deste
deploy. Não use `git add .`. Não faça reset. Não imprima senha.

## 1. Git no Mac

`git status`, `git diff`, `git log -8 --oneline`. Commit só dos arquivos
deste trabalho. `git push -u origin HEAD` para `origin` `main`. Sem force.

## 2. VPS

Senha em `~/.config/moopecrm/vps-ssh-pass`, exportada como `SSHPASS`,
sem eco. `sshpass -e ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no`.

Máquina `root@179.236.66.68`. Pasta `/opt/moopecrm`. Serviço `moopecrm`.

Depois do fetch, rode o script **do commit que acabou de entrar**, não o
que já estava no disco:

```bash
cd /opt/moopecrm
git fetch origin main
git show origin/main:scripts/atualizacrmvps.sh | bash
```

`block_until_ms` ≥ 600000. O build acontece com o serviço ligado.

## 3. Prova

Do Mac:

```bash
curl -sS -o /dev/null -w "public:%{http_code} redirect:%{redirect_url}\n" https://crm.facejus.com.br/
```

Esperado: **307**. Serviço `active`. HEAD da VPS igual ao SHA do push.
Na resposta: SHA, HTTP público, e que a construção foi ao lado. Sem senha
e sem o log inteiro do build.

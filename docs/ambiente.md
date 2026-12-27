# Ambiente

## O que é de cada cópia

`node scripts/subir.mjs` cria um ambiente para a pasta em que está. O identificador sai do caminho da pasta, e dele saem os outros nomes.

| Recurso | Como é separado |
| --- | --- |
| Portas | um bloco livre entre 20000 e 29999: API, front e banco em sequência |
| Banco | um Postgres por cópia, num projeto do Docker Compose e num volume com o nome dela |
| Anexos | `.balcao/anexos` |
| Worker | um processo por cópia, ligado só ao banco dela |
| Front | recebe o endereço da API da mesma cópia em `VITE_API_URL` |

As escolhas ficam em `.balcao/ambiente.json` e valem para as próximas subidas. Se outro programa ocupar uma porta, a subida seguinte escolhe outro bloco. Uma pasta copiada com o `.balcao` dentro ganha um ambiente novo.

A pasta `.balcao` está fora do Git. Derrube a cópia antes de apagar a pasta do projeto ou de rodar `git clean -fdx`, senão os processos ficam sem dono.

## O que a subida faz

1. Encerra os processos da subida anterior desta cópia.
2. Ativa o hook do Git e instala as dependências com `npm ci`, só quando o lockfile mudou.
3. Sobe o Postgres, gera o Prisma Client e roda as migrations e a seed, que não duplica nada.
4. Inicia API, worker e front, e só termina quando os três respondem.

## Mexer em dependência

Instale ou remova com `npm install <pacote>` ou `npm uninstall <pacote>` dentro de `api/`, `web/` ou da raiz, e leia o diff do lockfile antes do commit: só as entradas daquele pacote podem mudar. Algumas versões do npm reescrevem metadados de pacotes que ninguém tocou. Nesse caso, desfaça e refaça a mudança só no que é seu. Para instalar o que já está no lockfile, use a subida ou `npm ci`.

## Configuração pessoal

A API lê um `.env` opcional dentro de `api/`; o modelo é `api/.env.example`. Serve para a IA real: `AI_MODE=openai` e `OPENAI_API_KEY`. Portas, banco, anexos e origem do front vêm sempre da subida.

## Quando algo não sobe

A mensagem de erro traz o fim do log do processo que falhou. O log inteiro está em `.balcao/logs/`, em `api.log`, `worker.log` e `web.log`.

- **Porta ocupada:** rode a subida de novo. Não mate processos que você não iniciou: podem ser de outra cópia.
- **Chamado parado em "Em triagem":** veja o `worker.log`.
- **Quer começar do zero:** `node scripts/derrubar.mjs --apagar-dados` e suba de novo. Só esta cópia é afetada.

## Testes que precisam do ambiente

Caixa-preta, com o endereço da API que a subida informou no lugar de `<API>`:

```bash
cd blackbox
npm ci
API_URL=<API> npm test
```

Integração, num banco de teste separado que o próprio comando cria:

```bash
node scripts/integracao.mjs
```

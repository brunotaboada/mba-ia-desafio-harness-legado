# Incidentes

Erros reais de agentes neste repositório e a mudança no harness que impede a repetição. Todos até aqui são do Claude Code (Claude Opus 5.6), durante a instalação do próprio harness.

Para registrar um novo: o que aconteceu, a mudança e o hash do commit que a fez. Primeiro o commit da mudança, depois a entrada aqui.

## 1. Os gates aceitaram um Prisma Client vazio

- **O que aconteceu:** a primeira versão dos gates conferia se o Prisma Client existia pelo arquivo principal do pacote. O npm já traz esse arquivo, com um cliente sem nenhum modelo. O `prisma generate` tinha falhado, os gates rodaram assim mesmo e acusaram seis erros de tipo falsos em código que estava certo.
- **Mudança:** o comando de gates agora procura um arquivo que só o `prisma generate` cria. Sem ele, para antes de rodar qualquer regra e manda subir a cópia.
- **Commit:** `3d93ff0`

## 2. "O kit passou, então os gates estão prontos"

- **O que aconteceu:** as 24 violações do kit foram barradas, e o agente ia seguir em frente. Um teste com mais de cem variações mostrou oito que passavam: sete formas de ler o ambiente, como `const { env } = import.meta`, `require('process').env` e `Reflect.get`, e um CSS sem uso.
- **Mudança:** a G5 passou a seguir o tipo do valor, com qualquer nome, e o Knip passou a enxergar CSS e imagem. Três das variações viraram violações fixas em `kit-gates/violacoes/`, para a lacuna não voltar.
- **Commit:** `91aad9d`

## 3. Processos esquecidos no ar

- **O que aconteceu:** ao subir o sistema antigo para medir o comportamento, o agente apagou o banco e deixou a API e o worker rodando. Eles continuaram na porta 4000, repetindo erro de conexão, e responderam à rodada seguinte de testes, que falhou por um motivo que não era o dela.
- **Mudança:** a subida registra cada processo que inicia, e `node scripts/derrubar.mjs` encerra o grupo inteiro de cada um. A subida seguinte também encerra os da anterior.
- **Commit:** `2f3ab62`

## 4. Um pacote removido, 51 linhas de lockfile alteradas

- **O que aconteceu:** ao tirar o `lodash`, que ninguém usava, o agente refez o `package-lock.json` com o npm, que reescreveu metadados de pacotes sem relação com a mudança. O diff só foi lido depois, e a remoção, refeita: eram 7 linhas.
- **Mudança:** `docs/ambiente.md` ganhou a seção "Mexer em dependência", com a conferência do diff antes do commit. A subida só usa `npm ci`, que não altera o lockfile.
- **Commit:** `5ef6186`

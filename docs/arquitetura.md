# Arquitetura

## Caminho de uma requisição

```text
api/src/main.ts -> api/src/http/ -> api/src/services/ -> api/src/repositories/ -> Postgres
                                                      -> api/src/integrations/ -> IA
api/src/jobs/triage-worker.ts ---> api/src/services/ (triagem)
```

O `api/src/container.ts` monta os serviços com os repositórios, a IA e a configuração. A API e o worker partem dele. Rotas e serviços recebem o que usam por parâmetro, então um teste unitário não precisa de banco nem de variável de ambiente.

## Erros

Serviço falha com `DomainError`, de `api/src/domain/errors.ts`: um código e uma mensagem. O status HTTP de cada código fica na tabela de `api/src/http/errors.ts`. Um código novo só compila depois de entrar nela.

## Como criar

**Rota:** uma função em `api/src/http/routes/` que recebe os serviços e devolve o `Router`. Registre em `api/src/http/app.ts`. O usuário autenticado vem de `currentUser(res)`.

**Serviço:** uma classe em `api/src/services/`, com um teste `.test.ts` ao lado. Recebe repositórios e integrações no construtor. Monte no container.

**Consulta ao banco:** um método em `api/src/repositories/`, com a interface no mesmo arquivo. Devolve tipos de `api/src/domain/`, não do Prisma.

**Variável de ambiente:** uma linha no esquema de `api/src/config/env.ts`. Se o valor muda de uma cópia para outra, defina também em `scripts/ambiente/copia.mjs`.

**Mudança no banco:** altere `api/prisma/schema.prisma`, crie a migration e suba a cópia de novo. Não edite migration que já foi para a `main`.

## Front

`web/src/api/` fala com a API, `web/src/pages/` tem as telas e `web/src/config/env.ts`, o endereço. Os tipos das respostas são declarados em `web/src/api/`: o contrato entre as duas partes é o HTTP, e não um arquivo dividido.

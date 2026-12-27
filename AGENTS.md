# AGENTS.md

O Balcão é uma central de chamados: API (Express, Prisma e Postgres), worker de triagem com IA e front (React e Vite). Este arquivo é o índice. O detalhe fica em `docs/`, e você só abre o que a tarefa pedir.

## Comandos

Rode da raiz. Cada cópia do projeto (worktree ou clone) tem as próprias portas, banco, anexos e worker.

| Para | Comando |
| --- | --- |
| Subir esta cópia, ou aplicar mudança de dependência, schema ou seed | `node scripts/subir.mjs` |
| Derrubar esta cópia | `node scripts/derrubar.mjs` (com `--apagar-dados`, zera banco e anexos) |
| Rodar todos os gates | `node scripts/gates.mjs` |
| Rodar só algumas regras | `node scripts/gates.mjs G1 G2` |
| Testes de integração, com esta cópia no ar | `node scripts/integracao.mjs` |

A subida informa os endereços. Eles ficam em `.balcao/ambiente.json`, e os logs em `.balcao/logs/`. API, worker e front recarregam sozinhos quando o código muda.

## Contas da seed

| Papel | E-mail | Senha |
| --- | --- | --- |
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada

- `api/src/http/` traduz HTTP e chama serviços. Não conhece Prisma nem repositório.
- `api/src/services/` tem as regras de negócio. Não conhece Express, Multer nem `api/src/http/`. Falha com `DomainError`.
- `api/src/repositories/` é o único lugar com Prisma. `api/src/integrations/` é o único com `openai`.
- `api/src/container.ts` liga tudo. Serviço novo entra lá.
- Variável de ambiente e endereço só em `api/src/config/` e `web/src/config/`.
- `web/` nunca importa de `api/`, nem tipo.

## Antes de entregar

1. Os gates passam. O hook roda todos a cada commit; não use `--no-verify`.
2. Gate vermelho se resolve no código. Comentário de supressão e exclusão de arquivo não valem.
3. A API responde como antes: rode a suíte de `blackbox/`, como explica `docs/ambiente.md`.
4. Se você errou de um jeito que um gate, script ou documento teria evitado, mude o harness e registre em `docs/incidentes.md`.

## Onde está o detalhe

- `docs/ambiente.md`: isolamento das cópias, logs, caixa-preta e o que fazer quando algo não sobe.
- `docs/arquitetura.md`: caminho de uma requisição e como criar rota, serviço ou repositório.
- `docs/gates.md`: cada regra, a ferramenta, a motivação e como corrigir.
- `docs/incidentes.md`: erros de agentes e a mudança que impede a repetição.

# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express e Prisma, e o worker de triagem.
- `web/`: front em React e Vite.
- `blackbox/`: testes caixa-preta da API.
- `scripts/`: subida, derrubada e gates.

Agentes começam pelo [AGENTS.md](AGENTS.md).

## Como rodar

**Pré-requisitos:** Linux ou macOS, Git, Node.js 22.13 ou superior e Docker com Compose v2.

| Para | Comando |
| --- | --- |
| Subir | `node scripts/subir.mjs` |
| Derrubar | `node scripts/derrubar.mjs` |
| Derrubar e apagar banco e anexos | `node scripts/derrubar.mjs --apagar-dados` |
| Rodar os gates | `node scripts/gates.mjs` |

A subida instala as dependências, cria o banco, roda as migrations e a seed, inicia API, worker e front e ativa o hook do Git. Não há outro passo. Pode rodar de novo a qualquer hora, sem derrubar antes.

No fim, ela informa o que é desta cópia:

```text
Balcão no ar
  Front:  http://localhost:21061
  API:    http://localhost:21060
  Banco:  balcao_copia_a_9f8426 (postgresql://balcao:balcao@127.0.0.1:21062/balcao_copia_a_9f8426)
  Anexos: /projetos/copia-a/.balcao/anexos
  Logs:   /projetos/copia-a/.balcao/logs
```

Os números mudam de uma cópia para outra, e valem para as próximas subidas da mesma cópia. Para ter uma segunda, crie uma worktree e suba dentro dela:

```bash
git worktree add ../outra-copia
cd ../outra-copia
node scripts/subir.mjs
```

A IA roda em modo fake, por palavras-chave, sem chave nenhuma. Para usar a OpenAI, crie um `api/.env` a partir do `api/.env.example`.

## Contas da seed

| Papel | E-mail | Senha |
| --- | --- | --- |
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Testes

Os unitários rodam com os gates, sem banco. Os outros precisam da cópia no ar:

```bash
node scripts/integracao.mjs
cd blackbox && npm ci && API_URL=<API informada pela subida> npm test
```

## Gates

`node scripts/gates.mjs` roda todas as regras, não para na primeira falha e termina com uma linha por violação, como `G4 api/src/http/routes/stats.ts linha 2: importa ...`. O hook de `pre-commit`, em `.githooks/pre-commit`, roda o mesmo comando, com tipo e lint incluídos, e bloqueia o commit se algo falhar.

| Regra | O que garante | Ferramenta |
| --- | --- | --- |
| G1 | zero erro de tipo em `api/` e `web/` | `tsc` |
| G2 | lint sem erro e sem aviso em `api/` e `web/` | ESLint e typescript-eslint |
| G3 | testes unitários da API rodam e passam | Vitest |
| G4 | `api/src/http/` não importa Prisma nem repositório | verificador próprio, sobre o compilador do TypeScript |
| G5 | ambiente só em `api/src/config/` e `web/src/config/` | idem |
| G6 | `api/src/services/` não importa Express, Multer nem `api/src/http/` | idem |
| G7 | `openai` só em `api/src/integrations/` | idem |
| G8 | `web/` não importa de `api/` | idem |
| G9 | nenhum import circular | idem |
| G10 | nenhum arquivo, export ou dependência sem uso | Knip |
| G11 | endereço fixo (`localhost`, `/tmp/...`) só em config | verificador próprio |
| G12 | Prisma só em `api/src/repositories/` | idem |
| G13 | nenhum comentário de supressão | idem |
| G14 | `AGENTS.md` e `docs/` só citam caminho e comando que existem | verificador próprio de documentos |

G11 a G14 são deste projeto. A motivação de cada uma está em [docs/gates.md](docs/gates.md).

### Ver as regras próprias falharem

Cada uma tem um exemplo de violação em `kit-gates/violacoes/`. Com a cópia já instalada pela subida e o `git status` limpo, o kit planta o exemplo, roda os gates, confere e desfaz:

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G11
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G12
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G13
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G14
```

Para aplicar um exemplo à mão, copie o arquivo sem o `.modelo` e rode os gates:

```bash
cp kit-gates/violacoes/G12-prisma-no-job/arquivos/api/src/jobs/limpeza.ts.modelo api/src/jobs/limpeza.ts
node scripts/gates.mjs
rm api/src/jobs/limpeza.ts
```

## Decisões

**Isolamento das cópias.** O identificador de cada cópia sai do caminho da pasta. Dele saem um bloco de portas livres, um projeto do Docker Compose com Postgres e volume próprios, e o nome do banco. Anexos, logs e estado ficam em `.balcao/`, dentro da cópia e fora do Git. Um Postgres por cópia custa alguma memória a mais do que um só com várias bases, e em troca derrubar uma cópia nunca encosta em outra. Do lado do front, o endereço da API vem da subida e não tem valor padrão: sem ele, o front falha, em vez de conversar com a API errada. A origem aceita pelo CORS acompanha.

**Correção das violações.** Os gates vieram antes, acusaram 101 violações e guiaram a refatoração.

- Rotas viraram funções que recebem serviços. `api/src/container.ts` é o único lugar que liga serviço, repositório, IA e configuração (G4, G5).
- Serviços falham com `DomainError`, só com código e mensagem. O status HTTP de cada código fica em `api/src/http/errors.ts` (G6).
- Estatísticas, saúde do banco, sugestão de resposta e triagem saíram das rotas e do worker para serviços próprios. A chamada duplicada à OpenAI sumiu (G4, G7, G12).
- O front declara os próprios tipos (G8). A formatação da referência do chamado foi para o serviço de notificação, o que desfez o ciclo (G9).
- Saíram o módulo antigo de SLA, `lodash`, `axios` e os exports que ninguém usava (G10).

O comportamento foi comparado antes e depois com 102 requisições, incluindo casos de erro que a suíte caixa-preta não cobre. Status, cabeçalhos e corpos ficaram iguais.

**Verificador próprio.** Regras de import e de ambiente têm muitas formas de escrita: import só de tipo, `require`, `export from`, `const { env } = process`. Um verificador pequeno sobre o compilador do TypeScript trata todas do mesmo jeito e devolve a linha no formato pedido.

**Documentação para agentes.** O `CLAUDE.md` antigo tinha regras demais, e várias eram falsas: pastas, biblioteca e comandos que não existiam. Agora ele só aponta para o `AGENTS.md`, um índice curto. O detalhe fica em `docs/`, aberto quando a tarefa pede, e a G14 impede que volte a citar o que não existe.

## Registro de incidentes

[docs/incidentes.md](docs/incidentes.md): erros reais de agentes e a mudança no harness que evita cada repetição.

# Gates

`node scripts/gates.mjs` roda todas as regras em paralelo, não para na primeira falha e termina com uma linha por violação: a regra, o arquivo e o detalhe. Sai com código 1 se houver alguma. A saída completa de cada ferramenta fica em `.balcao/gates/`.

## As dez invariantes

| Regra | O que barra | Ferramenta | Como corrigir |
| --- | --- | --- | --- |
| G1 | erro de tipo em `api/` e `web/` | `tsc` | corrija o tipo |
| G2 | erro ou aviso de lint em `api/` e `web/` | ESLint, em `eslint.config.mjs` | `any` vira tipo ou `unknown`; o que não tem uso sai |
| G3 | teste unitário que falha ou é pulado | Vitest | corrija o código ou o teste |
| G4 | `api/src/http/` importando Prisma ou repositório | `scripts/gates/arquitetura.mjs` | passe por um serviço |
| G5 | ambiente lido fora de `api/src/config/` e `web/src/config/` | idem | leia lá e receba por parâmetro |
| G6 | `api/src/services/` importando Express, Multer ou `api/src/http/` | idem | receba valores simples e falhe com `DomainError` |
| G7 | `openai` fora de `api/src/integrations/` | idem | use o `AiClient` |
| G8 | `web/` importando arquivo de `api/` | idem | declare o tipo em `web/src/api/` |
| G9 | import circular em `api/src/` ou `web/src/` | idem | leve o que é comum para um terceiro arquivo |
| G10 | arquivo, export ou dependência sem uso em `api/` e `web/` | Knip, em `api/knip.json` e `web/knip.config.js` | apague |

O verificador de arquitetura usa o compilador do TypeScript, e não busca de texto. Ele conta import só de tipo, `require`, `import()`, `export from` e `import('x').Tipo`. Na G5, segue o tipo: `const { env } = process` também é violação.

## As regras deste projeto

### G11: endereço fixo só em config

Barra `localhost`, `127.0.0.1` e caminho absoluto como `/tmp/...` escritos em `api/src/` e `web/src/`, fora das pastas de config.

**Motivação:** duas cópias não rodavam juntas porque a origem do CORS, o endereço da API (em três arquivos do front) e a pasta de anexos eram fixos. A G5 não pega esse caso: um endereço escrito direto não lê ambiente nenhum.

### G12: Prisma só nos repositórios

Barra `@prisma/client` em `api/src/`, fora de `api/src/repositories/`.

**Motivação:** a G4 só olha as rotas. O worker abria uma conexão própria e repetia consultas, sem que nada acusasse.

### G13: nada de comentário de supressão

Barra `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` e as marcas do JSDoc que fazem o Knip ignorar um export.

**Motivação:** a documentação antiga mandava usar `any` "para não travar a entrega". Se o atalho existe, o agente usa. Com ele barrado, sobra corrigir.

### G14: a documentação não mente

Confere que todo caminho e todo `npm run` citados no `AGENTS.md` e em `docs/` existem, que o `AGENTS.md` tem no máximo 60 linhas e que o `CLAUDE.md` aponta para ele.

**Motivação:** o `CLAUDE.md` antigo citava pastas, uma biblioteca e um comando de migração que não existiam.

## Como ver cada regra falhar

As violações de exemplo ficam em `kit-gates/violacoes/`, com o `git status` limpo e os gates passando:

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs"
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G11
```

O primeiro comando testa todas as regras; o segundo, só uma. Rode o primeiro sempre que mexer na configuração de um gate.

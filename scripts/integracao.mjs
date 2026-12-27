#!/usr/bin/env node
// Testes de integração, num banco de teste só desta cópia. Precisa do ambiente no ar.
// Uso: node scripts/integracao.mjs
import { compose, executar, principal } from './ambiente/comandos.mjs'
import { lerCopia, urlDoBanco } from './ambiente/copia.mjs'

await principal(async () => {
  const copia = lerCopia()
  if (!copia) throw new Error('Suba esta cópia antes: node scripts/subir.mjs')
  const teste = `${copia.banco}_teste`
  const ambiente = { DATABASE_URL: urlDoBanco(copia, '_teste'), NODE_ENV: 'test' }

  const psql = (...argumentos) => compose(copia, 'exec', '--no-TTY', 'db', 'psql', '-U', 'balcao', '-d', copia.banco, ...argumentos)
  const existe = await psql('-tAc', `SELECT 1 FROM pg_database WHERE datname = '${teste}'`)
  if (existe.trim() !== '1') await psql('-c', `CREATE DATABASE "${teste}"`)

  await executar('npx', ['prisma', 'migrate', 'deploy'], { pasta: 'api', ambiente })
  console.log(await executar('npm', ['run', 'test:integration'], { pasta: 'api', ambiente }))
})

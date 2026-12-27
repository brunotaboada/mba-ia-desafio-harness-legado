#!/usr/bin/env node
// Sobe esta cópia do Balcão: banco migrado e com seed, API, worker e front. Pode rodar de novo a qualquer hora.
// Uso: node scripts/subir.mjs
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { compose, executar, principal } from './ambiente/comandos.mjs'
import { ambienteDaApi, criarCopia, enderecos, gravarCopia, lerCopia, LOGS, portaLivre, RAIZ, urlDoBanco } from './ambiente/copia.mjs'
import { arquivoDeLog, encerrar, esperarPronto, iniciar } from './ambiente/processos.mjs'

const passo = (texto) => console.log(`- ${texto}`)

/** `npm ci`, que respeita o lockfile, e só quando ele mudou desde a última instalação. */
async function instalar(pasta) {
  const lockfile = readFileSync(path.join(RAIZ, pasta, 'package-lock.json'))
  const marca = createHash('sha256').update(lockfile).update(process.version).digest('hex')
  const arquivo = path.join(RAIZ, pasta, 'node_modules/.balcao')
  if (existsSync(arquivo) && readFileSync(arquivo, 'utf8') === marca) return
  await executar('npm', ['ci', '--no-audit', '--no-fund'], { pasta })
  writeFileSync(arquivo, marca)
}

/** Mantém as portas da última subida, a menos que outro programa tenha ocupado alguma. */
async function prepararCopia() {
  const copia = lerCopia()
  if (!copia) return criarCopia()
  for (const processo of Object.values(copia.processos)) await encerrar(processo)
  copia.processos = {}
  const bancoNoAr = (await compose(copia, 'ps', '--quiet', 'db')).trim() !== ''
  const conferir = [copia.portas.api, copia.portas.web, ...(bancoNoAr ? [] : [copia.portas.banco])]
  const livres = await Promise.all(conferir.map(portaLivre))
  return livres.every(Boolean) ? copia : { ...copia, portas: (await criarCopia()).portas }
}

const responde = (url) => () => fetch(url).then((r) => r.ok, () => false)
const escreveu = (nome, trecho) => () => readFileSync(arquivoDeLog(nome), 'utf8').includes(trecho)
const binario = (pasta, nome) => path.join(RAIZ, pasta, 'node_modules/.bin', nome)

await principal(async () => {
  const copia = await prepararCopia()
  gravarCopia(copia)
  const { api, web } = enderecos(copia)
  const ambiente = ambienteDaApi(copia)

  passo('hook do Git e dependências')
  await executar('git', ['config', 'core.hooksPath', '.githooks'])
  await Promise.all(['.', 'api', 'web'].map(instalar))

  passo('banco: Postgres, migrations e seed (na primeira vez, o Docker baixa a imagem)')
  await compose(copia, 'up', '--detach', '--wait', 'db')
  await executar(binario('api', 'prisma'), ['generate'], { pasta: 'api', ambiente })
  await executar(binario('api', 'prisma'), ['migrate', 'deploy'], { pasta: 'api', ambiente })
  await executar('npm', ['run', 'seed'], { pasta: 'api', ambiente })

  passo('API, worker e front')
  const noAr = (nome, pasta, script, variaveis) => {
    copia.processos[nome] = iniciar(nome, 'npm', ['run', script], { pasta: path.join(RAIZ, pasta), ambiente: variaveis })
    gravarCopia(copia)
    return copia.processos[nome]
  }
  const processoDaApi = noAr('api', 'api', 'dev', ambiente)
  const processoDoWorker = noAr('worker', 'api', 'worker', ambiente)
  const processoDoFront = noAr('web', 'web', 'dev', { VITE_API_URL: api, WEB_PORT: String(copia.portas.web) })
  await Promise.all([
    esperarPronto('api', processoDaApi, responde(`${api}/api/health`)),
    esperarPronto('worker', processoDoWorker, escreveu('worker', 'worker de triagem rodando')),
    esperarPronto('web', processoDoFront, responde(web)),
  ])

  console.log(`
Balcão no ar
  Front:  ${web}
  API:    ${api}
  Banco:  ${copia.banco} (${urlDoBanco(copia)})
  Anexos: ${copia.anexos}
  Logs:   ${LOGS}

Para derrubar esta cópia: node scripts/derrubar.mjs`)
})

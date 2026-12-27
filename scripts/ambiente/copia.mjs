// O que é só desta cópia do projeto: identificador, portas, banco e pastas.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

export const RAIZ = realpathSync(path.resolve(import.meta.dirname, '../..'))
export const PASTA = path.join(RAIZ, '.balcao')
export const LOGS = path.join(PASTA, 'logs')
const ARQUIVO = path.join(PASTA, 'ambiente.json')

/** A faixa fica abaixo das portas que Linux e macOS sorteiam para conexões de saída. */
const PRIMEIRA_PORTA = 20000
const BLOCOS = 1000

const resumo = createHash('sha256').update(RAIZ).digest('hex')
const nome = path.basename(RAIZ).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'copia'
/** Sai do caminho da pasta: duas cópias nunca têm o mesmo, e a mesma cópia tem sempre o mesmo. */
const ID = `balcao_${nome}_${resumo.slice(0, 6)}`

export function lerCopia() {
  if (!existsSync(ARQUIVO)) return null
  const copia = JSON.parse(readFileSync(ARQUIVO, 'utf8'))
  // Pasta copiada ou movida com o .balcao dentro: esse ambiente é de outra cópia.
  return copia.raiz === RAIZ ? copia : null
}

export function gravarCopia(copia) {
  mkdirSync(LOGS, { recursive: true })
  mkdirSync(copia.anexos, { recursive: true })
  writeFileSync(ARQUIVO, `${JSON.stringify(copia, null, 2)}\n`)
}

function ouvir(porta, endereco) {
  return new Promise((pronto) => {
    const servidor = createServer()
    servidor.once('error', (erro) => pronto(erro.code !== 'EADDRINUSE' && erro.code !== 'EACCES'))
    servidor.listen({ port: porta, host: endereco, exclusive: true }, () => servidor.close(() => pronto(true)))
  })
}

/** Livre em todas as interfaces e no loopback: no macOS, uma coisa não garante a outra. */
export async function portaLivre(porta) {
  for (const endereco of ['0.0.0.0', '127.0.0.1', '::', '::1']) {
    if (!(await ouvir(porta, endereco))) return false
  }
  return true
}

async function escolherPortas() {
  const partida = parseInt(resumo.slice(6, 12), 16) % BLOCOS
  for (let i = 0; i < BLOCOS; i++) {
    const base = PRIMEIRA_PORTA + ((partida + i) % BLOCOS) * 10
    const portas = { api: base, web: base + 1, banco: base + 2 }
    const livres = await Promise.all(Object.values(portas).map(portaLivre))
    if (livres.every(Boolean)) return portas
  }
  throw new Error('Nenhum bloco de portas livre entre 20000 e 29999.')
}

export async function criarCopia() {
  return { raiz: RAIZ, id: ID, portas: await escolherPortas(), banco: ID, anexos: path.join(PASTA, 'anexos'), processos: {} }
}

export const urlDoBanco = ({ portas, banco }, sufixo = '') => `postgresql://balcao:balcao@127.0.0.1:${portas.banco}/${banco}${sufixo}`

export const enderecos = ({ portas }) => ({ api: `http://localhost:${portas.api}`, web: `http://localhost:${portas.web}` })

/** Variáveis da API e do worker. O que vem daqui vale mais que o api/.env, que é opcional. */
export const ambienteDaApi = (copia) => ({
  DATABASE_URL: urlDoBanco(copia),
  PORT: String(copia.portas.api),
  WEB_ORIGIN: enderecos(copia).web,
  UPLOAD_DIR: copia.anexos,
})

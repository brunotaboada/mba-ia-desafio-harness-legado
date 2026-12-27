import { spawn } from 'node:child_process'
import path from 'node:path'
import { RAIZ } from './copia.mjs'

/** Roda um comando até o fim, em silêncio. Se falhar, o erro traz a saída inteira. */
export function executar(comando, argumentos, { pasta = '.', ambiente = {} } = {}) {
  return new Promise((pronto, falhou) => {
    const filho = spawn(comando, argumentos, { cwd: path.join(RAIZ, pasta), env: { ...process.env, ...ambiente }, stdio: ['ignore', 'pipe', 'pipe'] })
    let saida = ''
    filho.stdout.on('data', (parte) => (saida += parte))
    filho.stderr.on('data', (parte) => (saida += parte))
    filho.on('error', (erro) => falhou(new Error(`Não consegui rodar ${comando}: ${erro.message}`)))
    filho.on('close', (codigo) => {
      if (codigo === 0) pronto(saida)
      else falhou(new Error(`Falhou (código ${codigo}): ${comando} ${argumentos.join(' ')}\n${saida.trimEnd()}`))
    })
  })
}

/** Docker Compose sempre no projeto desta cópia. */
export function compose({ id, banco, portas }, ...argumentos) {
  const ambiente = { BALCAO_BANCO: banco, BALCAO_PORTA_BANCO: String(portas.banco) }
  return executar('docker', ['compose', '--project-name', id, ...argumentos], { ambiente })
}

/** Falha com uma mensagem curta, em vez de um stack trace. */
export async function principal(acao) {
  try {
    await acao()
  } catch (erro) {
    console.error(`\n${erro.message}`)
    process.exitCode = 1
  }
}

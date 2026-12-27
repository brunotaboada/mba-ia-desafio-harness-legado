// Processos que ficam no ar depois que a subida termina: iniciar, reconhecer e encerrar.
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, openSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { LOGS } from './copia.mjs'

export const arquivoDeLog = (nome) => path.join(LOGS, `${nome}.log`)

/** Quando o processo começou, ou null. Distingue o nosso de outro que herdou o mesmo pid. */
function inicioDe(pid) {
  try {
    return execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null
  } catch {
    return null
  }
}

/** Inicia em grupo próprio, para que encerrar o grupo leve junto os filhos (tsx e vite criam os seus). */
export function iniciar(nome, comando, argumentos, { pasta, ambiente }) {
  const log = openSync(arquivoDeLog(nome), 'w')
  const filho = spawn(comando, argumentos, { cwd: pasta, env: { ...process.env, ...ambiente }, detached: true, stdio: ['ignore', log, log] })
  closeSync(log)
  filho.unref()
  return { pid: filho.pid, inicio: inicioDe(filho.pid) }
}

const vivo = ({ pid, inicio }) => inicio !== null && inicioDe(pid) === inicio

function grupoVivo(pid) {
  try {
    process.kill(-pid, 0)
    return true
  } catch (erro) {
    return erro.code === 'EPERM'
  }
}

export async function encerrar(processo) {
  if (!vivo(processo)) return
  process.kill(-processo.pid, 'SIGTERM')
  for (let i = 0; i < 50 && grupoVivo(processo.pid); i++) await esperar(100)
  if (grupoVivo(processo.pid)) process.kill(-processo.pid, 'SIGKILL')
}

/** Espera `pronto` devolver verdadeiro. Se o processo cair ou o prazo passar, falha mostrando o log. */
export async function esperarPronto(nome, processo, pronto, segundos = 60) {
  const limite = Date.now() + segundos * 1000
  while (Date.now() < limite) {
    if (await pronto()) return
    if (!vivo(processo)) break
    await esperar(200)
  }
  const fim = readFileSync(arquivoDeLog(nome), 'utf8').trimEnd().split('\n').slice(-20).join('\n')
  throw new Error(`${nome} não subiu. Fim de ${arquivoDeLog(nome)}:\n${fim}`)
}

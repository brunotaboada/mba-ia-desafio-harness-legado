#!/usr/bin/env node
// Roda todos os gates, sem parar na primeira falha, e termina com uma linha por violação.
// Uso: node scripts/gates.mjs [regras]     Ex.: node scripts/gates.mjs G1 G2
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const RAIZ = path.resolve(import.meta.dirname, '..')
const LOGS = path.join(RAIZ, '.balcao/gates')
const LIMITE = 180_000

const pedidas = process.argv.slice(2)
const relativo = (arquivo) => path.relative(RAIZ, path.resolve(RAIZ, arquivo)).split(path.sep).join('/')

/** Roda um script Node e guarda a saída inteira em .balcao/gates/<nome>.log. */
function rodar(nome, argumentos, pasta = '.') {
  return new Promise((pronto) => {
    const filho = spawn(process.execPath, argumentos, {
      cwd: path.join(RAIZ, pasta),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      timeout: LIMITE,
    })
    let saida = ''
    let erros = ''
    filho.stdout.on('data', (parte) => (saida += parte))
    filho.stderr.on('data', (parte) => (erros += parte))
    filho.on('close', (codigo) => {
      writeFileSync(path.join(LOGS, `${nome}.log`), `${saida}\n${erros}`)
      pronto({ nome, codigo, saida, erros })
    })
  })
}

const ferramenta = (pasta, caminho) => path.join(RAIZ, pasta, 'node_modules', caminho)

/** Ferramenta que falhou sem dizer onde ainda é uma falha: gate que quebra não pode passar. */
function semSilencio(regra, onde, { nome, codigo }, violacoes) {
  if (codigo === 0 || violacoes.length > 0) return violacoes
  return [{ regra, arquivo: onde, detalhe: `a ferramenta falhou; veja .balcao/gates/${nome}.log` }]
}

async function tipos(projeto, config = 'tsconfig.json') {
  const alvo = `${projeto}/${config}`
  const nome = `tipos-${projeto}-${path.basename(config, '.json')}`
  const resultado = await rodar(nome, [ferramenta(projeto, 'typescript/bin/tsc'), '--noEmit', '--pretty', 'false', '-p', alvo])
  const violacoes = [...resultado.saida.matchAll(/^(\S.*?)\((\d+),\d+\): error (TS\d+: .*)$/gm)].map(([, arquivo, linha, detalhe]) => ({
    regra: 'G1',
    arquivo: relativo(arquivo),
    linha,
    detalhe,
  }))
  return semSilencio('G1', alvo, resultado, violacoes)
}

async function lint() {
  const resultado = await rodar('lint', [ferramenta('.', 'eslint/bin/eslint.js'), 'api', 'web', 'scripts', '--max-warnings', '0', '--format', 'json'])
  const violacoes = lerJson(resultado.saida, []).flatMap(({ filePath, messages }) =>
    messages.map((m) => ({ regra: 'G2', arquivo: relativo(filePath), linha: m.line, detalhe: `${m.ruleId ?? 'erro'}: ${m.message}` })),
  )
  return semSilencio('G2', 'eslint.config.mjs', resultado, violacoes)
}

async function testes() {
  const relatorio = path.join(LOGS, 'testes.json')
  rmSync(relatorio, { force: true })
  const resultado = await rodar(
    'testes',
    [ferramenta('api', 'vitest/vitest.mjs'), 'run', '--allowOnly=false', '--reporter=default', '--reporter=json', `--outputFile.json=${relatorio}`],
    'api',
  )
  const { testResults = [] } = existsSync(relatorio) ? lerJson(readFileSync(relatorio, 'utf8'), {}) : {}
  const violacoes = testResults.flatMap(({ name, status, message, assertionResults }) => {
    // Teste pulado conta como falha: a regra pede que todos rodem.
    const ruins = assertionResults.filter((t) => t.status !== 'passed').map((t) => `${t.status}: ${t.fullName}`)
    if (ruins.length === 0 && status !== 'passed') ruins.push(message || 'o arquivo não rodou')
    return ruins.map((detalhe) => ({ regra: 'G3', arquivo: relativo(name), detalhe }))
  })
  // Promessa quebrada fora de um teste reprova a rodada, mas só a saída em texto diz de qual arquivo veio.
  for (const [, arquivo] of resultado.erros.matchAll(/originated in "(.+?)" test file/g)) {
    violacoes.push({ regra: 'G3', arquivo: relativo(path.join('api', arquivo)), detalhe: 'erro fora dos testes' })
  }
  return semSilencio('G3', 'api/vitest.config.mts', resultado, violacoes)
}

async function codigoMorto(projeto) {
  const nome = `codigo-morto-${projeto}`
  const resultado = await rodar(nome, [
    ferramenta('.', 'knip/bin/knip.js'),
    '--directory',
    projeto,
    '--no-progress',
    '--reporter',
    'json',
  ])
  const { issues = [] } = lerJson(resultado.saida, {})
  const violacoes = issues.flatMap(({ file, ...tipos }) =>
    Object.entries(tipos).flatMap(([tipo, itens]) =>
      (Array.isArray(itens) ? itens : []).flat().map((item) => ({
        regra: 'G10',
        arquivo: `${projeto}/${file}`,
        linha: item.line,
        detalhe: tipo === 'files' ? 'arquivo sem uso' : `${ROTULOS_DO_KNIP[tipo] ?? tipo}: ${item.name}`,
      })),
    ),
  )
  return semSilencio('G10', `código morto de ${projeto}/`, resultado, violacoes)
}

const ROTULOS_DO_KNIP = {
  dependencies: 'dependência sem uso',
  devDependencies: 'dependência sem uso',
  exports: 'export sem uso',
  types: 'tipo exportado sem uso',
  nsExports: 'export sem uso',
  nsTypes: 'tipo exportado sem uso',
  unlisted: 'dependência usada e não declarada',
  unresolved: 'import que não resolve',
}

async function proprio(nome) {
  const resultado = await rodar(nome, [path.join(RAIZ, `scripts/gates/${nome}.mjs`)])
  return semSilencio(nome === 'documentos' ? 'G14' : 'G4', `scripts/gates/${nome}.mjs`, resultado, lerJson(resultado.saida, []))
}

function lerJson(texto, padrao) {
  try {
    return JSON.parse(texto)
  } catch {
    return padrao
  }
}

const PASSOS = [
  { nome: 'tipos da API', regras: ['G1'], acao: () => tipos('api') },
  { nome: 'tipos do front', regras: ['G1'], acao: () => tipos('web') },
  { nome: 'tipos da configuração do front', regras: ['G1'], acao: () => tipos('web', 'tsconfig.node.json') },
  { nome: 'lint', regras: ['G2'], acao: lint },
  { nome: 'testes unitários', regras: ['G3'], acao: testes },
  { nome: 'arquitetura', regras: ['G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G11', 'G12', 'G13'], acao: () => proprio('arquitetura') },
  { nome: 'código morto da API', regras: ['G10'], acao: () => codigoMorto('api') },
  { nome: 'código morto do front', regras: ['G10'], acao: () => codigoMorto('web') },
  { nome: 'documentos', regras: ['G14'], acao: () => proprio('documentos') },
]

const conhecidas = new Set(PASSOS.flatMap((p) => p.regras))
const estranhas = pedidas.filter((r) => !conhecidas.has(r))
if (estranhas.length > 0) {
  console.error(`Regra desconhecida: ${estranhas.join(', ')}. Existem: ${[...conhecidas].join(', ')}`)
  process.exit(2)
}
// O schema.prisma só aparece depois do prisma generate; antes, o pacote traz um cliente vazio, e os erros de tipo enganam.
const precisa = ['node_modules/eslint', 'api/node_modules/.prisma/client/schema.prisma', 'web/node_modules/typescript']
const falta = precisa.filter((caminho) => !existsSync(path.join(RAIZ, caminho)))
if (falta.length > 0) {
  console.error('Faltam dependências nesta cópia. Rode antes: node scripts/subir.mjs')
  process.exit(2)
}

mkdirSync(LOGS, { recursive: true })
const querida = (regra) => pedidas.length === 0 || pedidas.includes(regra)
const inicio = Date.now()
const passos = PASSOS.filter((p) => p.regras.some(querida))
const todas = await Promise.all(
  passos.map(async ({ nome, regras, acao }) => {
    const comeco = Date.now()
    const violacoes = (await acao()).filter((v) => querida(v.regra))
    const tempo = ((Date.now() - comeco) / 1000).toFixed(1)
    console.log(`${violacoes.length === 0 ? 'ok   ' : 'FALHA'} ${nome} (${regras.filter(querida).join(', ')}) ${tempo}s`)
    return violacoes
  }),
)

const linhas = todas.flat().map(({ regra, arquivo, linha, detalhe }) => {
  const resumo = String(detalhe).split('\n')[0].slice(0, 200)
  return `${regra} ${arquivo} ${linha ? `linha ${linha}: ` : ''}${resumo}`
})
const unicas = [...new Set(linhas)].sort((x, y) => Number(x.slice(1, 3)) - Number(y.slice(1, 3)) || x.localeCompare(y))
console.log(`\n${((Date.now() - inicio) / 1000).toFixed(1)}s no total. Saída completa de cada ferramenta em .balcao/gates/`)
if (unicas.length === 0) {
  console.log('GATES APROVADOS')
} else {
  console.log(`GATES REPROVADOS: ${unicas.length} violações\n`)
  for (const linha of unicas) console.log(linha)
  process.exitCode = 1
}

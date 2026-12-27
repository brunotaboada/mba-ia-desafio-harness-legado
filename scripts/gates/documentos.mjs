// G14: a documentação dos agentes só cita o que existe. Saída: um JSON com as violações.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const RAIZ = path.resolve(import.meta.dirname, '../..')
const LIMITE_DO_INDICE = 60
const violacoes = []
const ler = (arquivo) => readFileSync(path.join(RAIZ, arquivo), 'utf8')
const violar = (arquivo, linha, detalhe) => violacoes.push({ regra: 'G14', arquivo, linha, detalhe })

const scripts = new Map(
  ['.', 'api', 'web', 'blackbox'].map((pasta) => [pasta, JSON.parse(ler(`${pasta}/package.json`)).scripts ?? {}]),
)
const DO_NPM = new Set(['ci', 'install', 'uninstall', 'run'])

/** Trechos entre crases, linhas de bloco de código e destinos de link. */
function trechos(texto) {
  let bloco = false
  return texto.split('\n').flatMap((linha, i) => {
    if (linha.trimStart().startsWith('```')) {
      bloco = !bloco
      return []
    }
    const achados = bloco
      ? [linha.replace(/(^|\s)#.*$/, '')]
      : [...linha.matchAll(/`([^`]+)`|\]\(([^)#]+)/g)].map(([, codigo, link]) => codigo ?? link)
    return achados.map((trecho) => ({ trecho, linha: i + 1 }))
  })
}

function conferir(arquivo) {
  for (const { trecho, linha } of trechos(ler(arquivo))) {
    for (const [, nome] of trecho.matchAll(/\bnpm (?:run )?([\w:-]+)/g)) {
      const existe = DO_NPM.has(nome) || [...scripts.values()].some((s) => nome in s)
      if (!existe) violar(arquivo, linha, `comando que não existe: npm run ${nome}`)
    }
    for (const palavra of trecho.split(/[\s"'=]+/)) {
      // Caminho: tem barra e só nomes. Rotas (/api/...), URLs, pacotes (@x/y), <campos> e globs ficam de fora.
      if (!/^\.{0,2}\/?[\w.-]+(\/[\w.-]+)*\/?$/.test(palavra) || !/\/|\.(md|mjs|json|sh|yml)$/.test(palavra)) continue
      if (palavra.startsWith('/') || palavra.startsWith('.balcao')) continue
      const existe = [RAIZ, path.dirname(path.join(RAIZ, arquivo))].some((base) => existsSync(path.resolve(base, palavra)))
      if (!existe) violar(arquivo, linha, `caminho que não existe: ${palavra}`)
    }
  }
}

for (const arquivo of ['AGENTS.md', ...readdirSync(path.join(RAIZ, 'docs')).filter((d) => d.endsWith('.md')).map((d) => `docs/${d}`)]) {
  if (existsSync(path.join(RAIZ, arquivo))) conferir(arquivo)
  else violar(arquivo, null, 'arquivo que não existe')
}
const linhas = existsSync(path.join(RAIZ, 'AGENTS.md')) ? ler('AGENTS.md').trimEnd().split('\n').length : 0
if (linhas > LIMITE_DO_INDICE) violar('AGENTS.md', linhas, `passou de ${LIMITE_DO_INDICE} linhas: leve o detalhe para docs/`)
if (!/@AGENTS\.md/.test(ler('CLAUDE.md'))) violar('CLAUDE.md', null, 'precisa apontar para o AGENTS.md')

process.stdout.write(JSON.stringify(violacoes))

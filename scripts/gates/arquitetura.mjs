// G4 a G9 e as regras próprias G11 a G13. Saída: um JSON com as violações.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { listar } from './arquivos.mjs'
import { importacoes } from './importacoes.mjs'

const RAIZ = path.resolve(import.meta.dirname, '../..')
const CODIGO = /\.([cm]?ts|[cm]?js|tsx|jsx)$/
const violacoes = []

const relativo = (arquivo) => path.relative(RAIZ, arquivo).split(path.sep).join('/')
const dentro = (arquivo, pasta) => `${relativo(arquivo)}/`.startsWith(pasta)
const violar = (regra, arquivo, linha, detalhe) => violacoes.push({ regra, arquivo: relativo(arquivo), linha, detalhe })

function abrirPrograma(projeto, arquivos) {
  const tsconfig = path.join(RAIZ, projeto, 'tsconfig.json')
  const { config } = ts.readConfigFile(tsconfig, ts.sys.readFile)
  // Sem o nome do tsconfig, o TypeScript não acha os tipos declarados nele, como os do Vite.
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, path.dirname(tsconfig), {}, tsconfig)
  const programa = ts.createProgram(arquivos, { ...options, allowJs: true, noEmit: true })
  const checker = programa.getTypeChecker()
  return { checker, options, fontes: arquivos.map((a) => programa.getSourceFile(a)).filter(Boolean) }
}

// --- Regras de dependência ---------------------------------------------------------------

const importaPacote = ({ pacotes }, ...nomes) => pacotes.some((p) => nomes.some((n) => p === n || p.startsWith(`${n}/`)))
const importaPasta = ({ destino }, pasta) => destino !== null && dentro(destino, pasta)

const DEPENDENCIAS = [
  {
    regra: 'G4',
    em: (a) => dentro(a, 'api/src/http/'),
    proibe: (i) => importaPacote(i, '@prisma/client', '.prisma/client') || importaPasta(i, 'api/src/repositories/'),
  },
  {
    regra: 'G6',
    em: (a) => dentro(a, 'api/src/services/'),
    proibe: (i) => importaPacote(i, 'express', 'express-serve-static-core', 'multer') || importaPasta(i, 'api/src/http/'),
  },
  {
    regra: 'G7',
    em: (a) => !dentro(a, 'api/src/integrations/'),
    proibe: (i) => importaPacote(i, 'openai'),
  },
  {
    regra: 'G8',
    em: (a) => dentro(a, 'web/'),
    proibe: (i) => importaPasta(i, 'api/'),
  },
  {
    regra: 'G12',
    em: (a) => dentro(a, 'api/src/') && !dentro(a, 'api/src/repositories/'),
    proibe: (i) => importaPacote(i, '@prisma/client', '.prisma/client'),
  },
]

function conferirDependencias(arquivo, imports) {
  for (const { regra, em, proibe } of DEPENDENCIAS) {
    if (!em(arquivo.fileName)) continue
    for (const i of imports.filter(proibe)) violar(regra, arquivo.fileName, i.linha, `importa ${i.especificador}`)
  }
}

// --- G9: ciclos --------------------------------------------------------------------------

/** Cada grupo de arquivos que se alcançam uns aos outros (Tarjan). */
function ciclos(grafo) {
  const indice = new Map()
  const menor = new Map()
  const pilha = []
  const grupos = []
  function visitar(no) {
    indice.set(no, indice.size)
    menor.set(no, indice.get(no))
    pilha.push(no)
    for (const vizinho of grafo.get(no)) {
      if (!indice.has(vizinho)) visitar(vizinho)
      if (pilha.includes(vizinho)) menor.set(no, Math.min(menor.get(no), menor.get(vizinho)))
    }
    if (menor.get(no) !== indice.get(no)) return
    const grupo = pilha.splice(pilha.indexOf(no))
    if (grupo.length > 1 || grafo.get(no).has(no)) grupos.push(grupo)
  }
  for (const no of grafo.keys()) if (!indice.has(no)) visitar(no)
  return grupos
}

function conferirCiclos(pasta, porArquivo) {
  const nos = [...porArquivo.keys()].filter((a) => dentro(a, pasta))
  const grafo = new Map(nos.map((a) => [a, new Set(porArquivo.get(a).map((i) => i.destino).filter((d) => nos.includes(d)))]))
  for (const grupo of ciclos(grafo)) {
    const nomes = grupo.map((a) => path.basename(a)).join(', ')
    for (const arquivo of grupo) violar('G9', arquivo, null, `import circular entre ${nomes}`)
  }
}

// --- G5: ambiente ------------------------------------------------------------------------

const semEnfeite = (no) =>
  ts.isParenthesizedExpression(no) || ts.isAsExpression(no) || ts.isNonNullExpression(no) || ts.isSatisfiesExpression(no) || ts.isTypeAssertionExpression(no)
    ? semEnfeite(no.expression)
    : no

const DONO_DO_AMBIENTE = /^((globalThis|global)\.)?process$|^import\.meta$|^require\(['"`](node:)?process['"`]\)$/

/** O valor é `process` ou `import.meta`, com qualquer nome. O texto cobre os casos em que o tipo se perdeu, como `as any`. */
function temAmbiente(no, checker) {
  if (DONO_DO_AMBIENTE.test(semEnfeite(no).getText())) return true
  const env = checker.getTypeAtLocation(no).getProperty('env')
  return env?.declarations?.some((d) => ['Process', 'ImportMeta'].includes(d.parent?.name?.text)) ?? false
}

function leAmbiente(no, checker) {
  const ehEnv = (nome) => nome?.text === 'env' || checker.getTypeAtLocation(nome).value === 'env'
  // process.env, process['env'], process[nome]
  if (ts.isPropertyAccessExpression(no)) return no.name.text === 'env' && temAmbiente(no.expression, checker)
  if (ts.isElementAccessExpression(no)) return ehEnv(no.argumentExpression) && temAmbiente(no.expression, checker)
  // Reflect.get(process, 'env')
  if (ts.isCallExpression(no) && no.arguments.length > 1) return ehEnv(no.arguments[1]) && temAmbiente(no.arguments[0], checker)
  // const { env } = process
  if (ts.isBindingElement(no) && ts.isObjectBindingPattern(no.parent)) {
    if ((no.propertyName ?? no.name).text !== 'env') return false
    const origem = no.parent.parent.initializer
    return temAmbiente(no.parent, checker) || (origem !== undefined && temAmbiente(origem, checker))
  }
  // import { env } from 'node:process'
  if (ts.isImportSpecifier(no) || ts.isExportSpecifier(no)) {
    const origem = (ts.isImportSpecifier(no) ? no.parent.parent.parent : no.parent.parent).moduleSpecifier
    return /^(node:)?process$/.test(origem?.text ?? '') && (no.propertyName ?? no.name).text === 'env'
  }
  return false
}

// --- G11: endereço fixo ------------------------------------------------------------------

const ENDERECO_FIXO = /\b(localhost|127\.0\.0\.1|0\.0\.0\.0)\b|^\/(tmp|var|home|Users)\//
const temTexto = (no) => ts.isStringLiteralLike(no) || ts.isTemplateHead(no) || ts.isTemplateMiddleOrTemplateTail(no) || ts.isJsxText(no)

// --- G13: supressão ----------------------------------------------------------------------

const SUPRESSAO = /eslint-(disable|enable)|\/\*\s*eslint\s|@ts-(ignore|expect-error|nocheck)|(\/\/|\*).*@(public|beta|alias)\b/

function conferirLinhas(arquivo, checker) {
  const nome = arquivo.fileName
  const linha = (no) => arquivo.getLineAndCharacterOfPosition(no.getStart(arquivo)).line + 1
  function visitar(no) {
    if (leAmbiente(no, checker)) violar('G5', nome, linha(no), `lê ${no.getText().slice(0, 60)} fora de config/`)
    if (temTexto(no) && ENDERECO_FIXO.test(no.text)) violar('G11', nome, linha(no), `endereço fixo: ${no.text.trim().slice(0, 60)}`)
    ts.forEachChild(no, visitar)
  }
  if (!dentro(nome, 'api/src/config/') && !dentro(nome, 'web/src/config/')) visitar(arquivo)
  arquivo.text.split('\n').forEach((texto, i) => {
    const achado = SUPRESSAO.exec(texto)
    if (achado) violar('G13', nome, i + 1, `comentário de supressão: ${achado[0].trim()}`)
  })
}

// --- Execução ----------------------------------------------------------------------------

for (const projeto of ['api', 'web']) {
  const { checker, options, fontes } = abrirPrograma(projeto, listar(path.join(RAIZ, projeto), CODIGO))
  const porArquivo = new Map(fontes.map((f) => [f.fileName, importacoes(f, checker, options)]))
  for (const fonte of fontes) {
    conferirDependencias(fonte, porArquivo.get(fonte.fileName))
    if (dentro(fonte.fileName, `${projeto}/src/`)) conferirLinhas(fonte, checker)
  }
  conferirCiclos(`${projeto}/src/`, porArquivo)
}

// G8 também vale para CSS e HTML, que importam por texto.
for (const arquivo of listar(path.join(RAIZ, 'web'), /\.(css|html)$/)) {
  readFileSync(arquivo, 'utf8').split('\n').forEach((texto, i) => {
    for (const [, alvo] of texto.matchAll(/["'(](\.{1,2}\/[^"')]+)["')]/g)) {
      if (dentro(path.resolve(path.dirname(arquivo), alvo), 'api/')) violar('G8', arquivo, i + 1, `importa ${alvo}`)
    }
  })
}

process.stdout.write(JSON.stringify(violacoes))

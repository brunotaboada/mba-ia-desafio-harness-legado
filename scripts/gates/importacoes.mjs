// Lê um arquivo com o parser do TypeScript e devolve tudo que ele importa, inclusive só por tipo.
import path from 'node:path'
import ts from 'typescript'

/** O texto de um literal, ou o começo fixo de um texto montado (`'../repositories/' + nome`). */
function textoFixo(no) {
  if (!no) return undefined
  if (ts.isStringLiteralLike(no)) return no.text
  if (ts.isTemplateExpression(no)) return no.head.text || undefined
  if (ts.isBinaryExpression(no) || ts.isParenthesizedExpression(no)) return textoFixo(no.left ?? no.expression)
  return undefined
}

/** `require(x)`, `require.resolve(x)`, `import(x)`, `import.meta.glob(x)` e o que `createRequire` devolve. */
function carregaModulo(chamada, checker) {
  const alvo = chamada.expression
  if (alvo.kind === ts.SyntaxKind.ImportKeyword) return true
  const texto = alvo.getText()
  if (/(^|\.)require(\.resolve)?$/.test(texto) || /^import\.meta\.(glob|resolve)$/.test(texto)) return true
  return ['Require', 'NodeRequire', 'NodeJSRequire'].includes(checker.getTypeAtLocation(alvo).symbol?.name)
}

function especificadores(no, checker) {
  if (ts.isImportDeclaration(no) || ts.isExportDeclaration(no)) return [no.moduleSpecifier]
  if (ts.isExternalModuleReference(no)) return [no.expression]
  if (ts.isImportTypeNode(no)) return [ts.isLiteralTypeNode(no.argument) ? no.argument.literal : undefined]
  if (ts.isModuleDeclaration(no) && ts.isStringLiteral(no.name)) return [no.name]
  if (ts.isCallExpression(no) && carregaModulo(no, checker)) {
    return no.arguments.flatMap((a) => (ts.isArrayLiteralExpression(a) ? [...a.elements] : [a]))
  }
  if (ts.isNewExpression(no) && no.expression.getText() === 'URL' && /import\.meta\.url/.test(no.arguments?.[1]?.getText() ?? '')) {
    return [no.arguments[0]]
  }
  return []
}

export function importacoes(arquivo, checker, opcoes) {
  const achadas = []
  const linha = (pos) => arquivo.getLineAndCharacterOfPosition(pos).line + 1

  function registrar(especificador, pos) {
    const modulo = ts.resolveModuleName(especificador, arquivo.fileName, opcoes, ts.sys).resolvedModule
    const externo = modulo?.isExternalLibraryImport ?? !/^[./]/.test(especificador)
    const semSufixo = especificador.replace(/[?#].*$/, '')
    achadas.push({
      especificador,
      linha: linha(pos),
      // O nome real conta mesmo se o pacote foi instalado com apelido.
      pacotes: externo ? [semSufixo, modulo?.packageId?.name].filter(Boolean) : [],
      // Sem resolução (arquivo de outro tipo, texto montado), vale o endereço escrito.
      destino: externo ? null : (modulo?.resolvedFileName ?? path.resolve(path.dirname(arquivo.fileName), semSufixo)),
    })
  }

  function visitar(no) {
    for (const especificador of especificadores(no, checker)) {
      const texto = textoFixo(especificador)
      if (texto) registrar(texto, especificador.getStart(arquivo))
    }
    ts.forEachChild(no, visitar)
  }
  visitar(arquivo)
  for (const ref of arquivo.referencedFiles) registrar(/^[./]/.test(ref.fileName) ? ref.fileName : `./${ref.fileName}`, ref.pos)
  for (const ref of arquivo.typeReferenceDirectives) registrar(ref.fileName, ref.pos)
  return achadas
}

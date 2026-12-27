import { readdirSync } from 'node:fs'
import path from 'node:path'

/** Dependências e a saída de build de api/ e web/. Uma pasta `dist` dentro de src/ é código, e entra. */
const deFora = (caminho) => /[\\/]node_modules$|[\\/](api|web)[\\/]dist$/.test(caminho)

/** Todos os arquivos de `pasta`, em caminho absoluto. */
export function listar(pasta, extensoes) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = path.join(pasta, item.name)
    if (item.isDirectory()) return deFora(caminho) ? [] : listar(caminho, extensoes)
    return extensoes.test(item.name) ? [caminho] : []
  })
}

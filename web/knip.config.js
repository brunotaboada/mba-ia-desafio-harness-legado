// CSS e imagem também são arquivos do projeto. O Knip só olha extensões que sabe ler, então aqui elas "compilam" para nada.
const semImports = () => ''

export default {
  entry: ['src/main.tsx'],
  project: ['src/**/*'],
  compilers: { css: semImports, svg: semImports, png: semImports, jpg: semImports },
}

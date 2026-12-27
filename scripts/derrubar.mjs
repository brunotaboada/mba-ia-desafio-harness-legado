#!/usr/bin/env node
// Encerra tudo que a subida desta cópia iniciou. Os dados ficam; com --apagar-dados, somem também.
// Uso: node scripts/derrubar.mjs [--apagar-dados]
import { rmSync } from 'node:fs'
import { compose, principal } from './ambiente/comandos.mjs'
import { gravarCopia, lerCopia } from './ambiente/copia.mjs'
import { encerrar } from './ambiente/processos.mjs'

await principal(async () => {
  const copia = lerCopia()
  if (!copia) return console.log('Esta cópia não tem ambiente para derrubar.')
  const apagar = process.argv.includes('--apagar-dados')

  await Promise.all(Object.values(copia.processos).map(encerrar))
  await compose(copia, 'down', '--remove-orphans', ...(apagar ? ['--volumes'] : []))
  if (apagar) rmSync(copia.anexos, { recursive: true, force: true })
  gravarCopia({ ...copia, processos: {} })
  console.log(apagar ? 'Cópia derrubada, e os dados dela apagados.' : 'Cópia derrubada. Banco e anexos continuam guardados.')
})

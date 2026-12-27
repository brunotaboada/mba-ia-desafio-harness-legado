import { env } from '../config/env'
import { services } from '../container'

async function loop() {
  try {
    await services.triage.runOnce()
  } catch (err) {
    console.log('erro no worker', err)
  }
  setTimeout(loop, env.TRIAGE_INTERVAL_MS)
}

console.log(`worker de triagem rodando a cada ${env.TRIAGE_INTERVAL_MS}ms`)
loop()

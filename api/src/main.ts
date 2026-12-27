import { env } from './config/env'
import { services } from './container'
import { createApp } from './http/app'

const app = createApp({ webOrigin: env.WEB_ORIGIN, jwtSecret: env.JWT_SECRET, ...services })

app.listen(env.PORT, () => {
  console.log(`API rodando na porta ${env.PORT}`)
})

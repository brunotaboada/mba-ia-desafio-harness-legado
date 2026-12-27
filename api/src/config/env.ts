import path from 'node:path'
import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().default('dev-secret'),
  // Qualquer valor diferente de `openai` cai no modo fake.
  AI_MODE: z.enum(['fake', 'openai']).catch('fake'),
  OPENAI_API_KEY: z.string().optional(),
  // Dentro da cópia, para duas cópias nunca dividirem a pasta de anexos.
  UPLOAD_DIR: z.string().default(path.resolve(__dirname, '../../../.balcao/anexos')),
  TRIAGE_INTERVAL_MS: z.coerce.number().default(2000),
})

// Variável vazia conta como ausente.
const definidas = Object.entries(process.env).filter(([, valor]) => valor !== '')

export const env = schema.parse(Object.fromEntries(definidas))

import express from 'express'
import cors from 'cors'
import { AttachmentService } from '../services/attachment-service'
import { AuthService } from '../services/auth-service'
import { HealthService } from '../services/health-service'
import { StatsService } from '../services/stats-service'
import { SuggestionService } from '../services/suggestion-service'
import { TicketService } from '../services/ticket-service'
import { errorHandler, notFoundHandler } from './errors'
import { createAuth } from './middlewares/auth'
import { attachmentRoutes } from './routes/attachments'
import { authRoutes } from './routes/auth'
import { healthRoutes } from './routes/health'
import { statsRoutes } from './routes/stats'
import { ticketRoutes } from './routes/tickets'

type Dependencies = {
  webOrigin: string
  jwtSecret: string
  health: HealthService
  users: AuthService
  tickets: TicketService
  attachments: AttachmentService
  suggestions: SuggestionService
  stats: StatsService
}

export function createApp({ webOrigin, jwtSecret, ...services }: Dependencies) {
  const app = express()
  const auth = createAuth(jwtSecret)

  app.use(cors({ origin: webOrigin }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(services.health))
  app.use('/api/auth', authRoutes(auth, services.users))
  app.use('/api/tickets', ticketRoutes(auth, services))
  app.use('/api/attachments', attachmentRoutes(auth, services.attachments))
  app.use('/api/stats', statsRoutes(auth, services.stats))

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

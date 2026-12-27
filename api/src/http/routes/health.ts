import { Router } from 'express'
import { HealthService } from '../../services/health-service'
import { asyncHandler } from '../errors'

export function healthRoutes(health: HealthService) {
  const router = Router()

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      if (await health.databaseIsUp()) return res.json({ status: 'ok', db: 'ok' })
      res.status(503).json({ error: 'db_unavailable', message: 'Banco de dados não responde' })
    }),
  )

  return router
}

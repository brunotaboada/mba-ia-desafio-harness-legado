import { Router } from 'express'
import { StatsService } from '../../services/stats-service'
import { asyncHandler } from '../errors'
import { Auth, requireRole } from '../middlewares/auth'

export function statsRoutes(auth: Auth, stats: StatsService) {
  const router = Router()

  router.get(
    '/',
    auth.requireAuth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      res.json(await stats.summary())
    }),
  )

  return router
}

import { Router } from 'express'
import { AuthService } from '../../services/auth-service'
import { asyncHandler } from '../errors'
import { Auth, currentUser } from '../middlewares/auth'

export function authRoutes(auth: Auth, users: AuthService) {
  const router = Router()

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      res.status(201).json(await users.register(req.body))
    }),
  )

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const user = await users.login(req.body)
      res.json({ token: auth.signToken(user), user })
    }),
  )

  router.get(
    '/me',
    auth.requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await users.getProfile(currentUser(res).id))
    }),
  )

  return router
}

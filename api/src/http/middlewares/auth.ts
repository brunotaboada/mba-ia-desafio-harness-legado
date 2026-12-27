import type { NextFunction, Request, Response } from 'express'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { CurrentUser, Role } from '../../domain/user'

export function createAuth(secret: string) {
  return {
    signToken(user: CurrentUser) {
      return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '8h' })
    },

    requireAuth(req: Request, res: Response, next: NextFunction) {
      const header = req.headers.authorization
      if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
      }
      try {
        const payload = jwt.verify(header.slice(7), secret) as JwtPayload
        res.locals.user = { id: payload.sub, role: payload.role }
      } catch {
        return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
      }
      next()
    },
  }
}

export type Auth = ReturnType<typeof createAuth>

/** O usuário que o requireAuth guardou nesta requisição. */
export function currentUser(res: Response) {
  return res.locals.user as CurrentUser
}

export function requireRole(...roles: Role[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(currentUser(res).role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    next()
  }
}

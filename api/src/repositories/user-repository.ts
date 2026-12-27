import { User } from '../domain/user'
import { prisma } from './prisma'

export type NewUser = Pick<User, 'name' | 'email' | 'passwordHash'> & Partial<Pick<User, 'role'>>

export interface UserRepository {
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  create(data: NewUser): Promise<User>
}

export const userRepository: UserRepository = {
  findById(id) {
    return prisma.user.findUnique({ where: { id } })
  },

  findByEmail(email) {
    return prisma.user.findUnique({ where: { email } })
  },

  create(data) {
    return prisma.user.create({ data })
  },
}

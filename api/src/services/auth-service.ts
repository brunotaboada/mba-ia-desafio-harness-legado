import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { DomainError } from '../domain/errors'
import { User } from '../domain/user'
import { UserRepository } from '../repositories/user-repository'

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres'),
})

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string(),
})

/** Os campos que podem sair da API. O hash da senha nunca sai. */
function toPublicUser({ id, name, email, role }: User) {
  return { id, name, email, role }
}

export class AuthService {
  constructor(private users: UserRepository) {}

  async register(input: unknown) {
    const { name, email, password } = parse(registerSchema, input)
    if (await this.users.findByEmail(email)) throw new DomainError('email_taken', 'E-mail já cadastrado')
    const passwordHash = await bcrypt.hash(password, 10)
    return toPublicUser(await this.users.create({ name, email, passwordHash, role: 'customer' }))
  }

  async login(input: unknown) {
    const { email, password } = parse(loginSchema, input)
    const user = await this.users.findByEmail(email)
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new DomainError('invalid_credentials', 'E-mail ou senha inválidos')
    }
    return toPublicUser(user)
  }

  async getProfile(id: string) {
    const user = await this.users.findById(id)
    if (!user) throw new DomainError('unauthorized', 'Usuário não encontrado')
    return toPublicUser(user)
  }
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw new DomainError('validation_error', parsed.error.issues[0].message)
  return parsed.data
}

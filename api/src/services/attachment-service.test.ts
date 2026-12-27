import { describe, expect, it } from 'vitest'
import { DomainError } from '../domain/errors'
import { Attachment, Ticket } from '../domain/ticket'
import { CurrentUser } from '../domain/user'
import { AttachmentRepository } from '../repositories/attachment-repository'
import { AttachmentService, UploadedFile } from './attachment-service'

const ticketDoCliente = { id: 't1', customerId: 'c1' } as Ticket

const tickets = {
  async getById(user: CurrentUser, id: string) {
    if (id !== ticketDoCliente.id || user.id !== ticketDoCliente.customerId) {
      throw new DomainError('not_found', 'Chamado não encontrado')
    }
    return ticketDoCliente
  },
}

const fakeAttachments: AttachmentRepository = {
  create: async (data): Promise<Attachment> => ({ id: 'att1', createdAt: new Date(), ...data }),
  findById: async () => null,
}

const dono: CurrentUser = { id: 'c1', role: 'customer' }
const outro: CurrentUser = { id: 'c2', role: 'customer' }
const arquivo: UploadedFile = { originalName: 'a.txt', mimeType: 'text/plain', size: 10, content: Buffer.from('') }

describe('AttachmentService', () => {
  // Nenhum destes casos chega a gravar, então a pasta nunca é criada.
  const service = new AttachmentService(fakeAttachments, tickets, 'pasta-que-nao-existe')

  it('exige arquivo', async () => {
    await expect(service.upload(dono, 't1', undefined)).rejects.toMatchObject({ code: 'validation_error' })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    const grande = { ...arquivo, size: 5 * 1024 * 1024 + 1 }
    await expect(service.upload(dono, 't1', grande)).rejects.toMatchObject({ code: 'file_too_large' })
  })

  it('recusa tipo não suportado', async () => {
    const gif = { ...arquivo, originalName: 'a.gif', mimeType: 'image/gif' }
    await expect(service.upload(dono, 't1', gif)).rejects.toMatchObject({ code: 'unsupported_type' })
  })

  it('não deixa outro cliente enviar', async () => {
    await expect(service.upload(outro, 't1', undefined)).rejects.toMatchObject({ code: 'not_found' })
  })
})

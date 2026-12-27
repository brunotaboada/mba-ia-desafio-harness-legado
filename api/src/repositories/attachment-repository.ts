import { Attachment } from '../domain/ticket'
import { prisma } from './prisma'

export interface AttachmentRepository {
  create(data: Omit<Attachment, 'id' | 'createdAt'>): Promise<Attachment>
  findById(id: string): Promise<Attachment | null>
}

export const attachmentRepository: AttachmentRepository = {
  create(data) {
    return prisma.attachment.create({ data })
  },

  findById(id) {
    return prisma.attachment.findUnique({ where: { id } })
  },
}

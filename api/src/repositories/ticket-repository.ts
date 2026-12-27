import { prisma } from './prisma'
import { Ticket, TicketCategory, TicketCount, TicketDetails, TicketPriority, TicketStatus } from '../domain/ticket'

export type TicketFilter = {
  customerId?: string
  status?: TicketStatus
}

export type TicketUpdate = Partial<Pick<Ticket, 'status' | 'assigneeId' | 'category' | 'priority' | 'triageStatus'>>

export interface TicketRepository {
  create(data: Pick<Ticket, 'title' | 'description' | 'customerId'>): Promise<Ticket>
  findById(id: string): Promise<Ticket | null>
  findByIdWithDetails(id: string): Promise<TicketDetails | null>
  list(filter: TicketFilter, page: number, pageSize: number): Promise<{ items: Ticket[]; total: number }>
  update(id: string, data: TicketUpdate): Promise<Ticket>
}

export interface TriageQueue {
  /** Os chamados à espera de triagem, do mais antigo para o mais novo. */
  listPendingTriage(limit: number): Promise<Ticket[]>
  update(id: string, data: TicketUpdate): Promise<Ticket>
}

export interface TicketCounter {
  countByStatus(): Promise<TicketCount<TicketStatus>>
  countByCategory(): Promise<TicketCount<TicketCategory | null>>
  countByPriority(): Promise<TicketCount<TicketPriority | null>>
}

export const ticketRepository: TicketRepository & TriageQueue & TicketCounter = {
  create(data) {
    return prisma.ticket.create({ data })
  },

  findById(id) {
    return prisma.ticket.findUnique({ where: { id } })
  },

  findByIdWithDetails(id) {
    return prisma.ticket.findUnique({
      where: { id },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { id: true, name: true, role: true } } },
        },
        attachments: { orderBy: { createdAt: 'asc' } },
      },
    })
  },

  async list({ customerId, status }, page, pageSize) {
    // Para o Prisma, filtro `undefined` é o mesmo que nenhum filtro.
    const where = { customerId, status }
    const [items, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.ticket.count({ where }),
    ])
    return { items, total }
  },

  update(id, data) {
    return prisma.ticket.update({ where: { id }, data })
  },

  listPendingTriage(limit) {
    return prisma.ticket.findMany({
      where: { triageStatus: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    })
  },

  async countByStatus() {
    const rows = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.status, total: row._count._all }))
  },

  async countByCategory() {
    const rows = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.category, total: row._count._all }))
  },

  async countByPriority() {
    const rows = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.priority, total: row._count._all }))
  },
}

import { TicketCategory, TicketCount, TicketPriority, TicketStatus } from '../domain/ticket'
import { TicketCounter } from '../repositories/ticket-repository'

type Triaged<T extends string> = T | 'untriaged'

function fill<K extends string>(totals: Record<K, number>, rows: TicketCount<K | null>, emptyKey?: K) {
  for (const { value, total } of rows) {
    const key = value ?? emptyKey
    if (key !== undefined) totals[key] = total
  }
  return totals
}

export class StatsService {
  constructor(private tickets: TicketCounter) {}

  async summary() {
    const [status, category, priority] = await Promise.all([
      this.tickets.countByStatus(),
      this.tickets.countByCategory(),
      this.tickets.countByPriority(),
    ])
    return {
      byStatus: fill<TicketStatus>({ open: 0, in_progress: 0, resolved: 0 }, status),
      byCategory: fill<Triaged<TicketCategory>>(
        { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 },
        category,
        'untriaged',
      ),
      byPriority: fill<Triaged<TicketPriority>>({ low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 }, priority, 'untriaged'),
    }
  }
}

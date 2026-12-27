import { Ticket } from '../domain/ticket'

type TicketRef = Pick<Ticket, 'id' | 'title'>

export function formatTicketRef(ticket: TicketRef) {
  return `#${ticket.id.slice(0, 8)} (${ticket.title})`
}

export function notifyAssignee(ticket: TicketRef, assigneeId: string) {
  console.log(`[notificacao] chamado ${formatTicketRef(ticket)} atribuido para ${assigneeId}`)
}

import { AiClient } from '../integrations/ai-client'
import { TriageQueue } from '../repositories/ticket-repository'

const BATCH_SIZE = 10

export class TriageService {
  constructor(
    private queue: TriageQueue,
    private ai: Pick<AiClient, 'classifyTicket'>,
  ) {}

  /** Classifica um lote de chamados pendentes. Falha num chamado não interrompe os outros. */
  async runOnce() {
    for (const ticket of await this.queue.listPendingTriage(BATCH_SIZE)) {
      try {
        const { category, priority } = await this.ai.classifyTicket(ticket)
        await this.queue.update(ticket.id, { category, priority, triageStatus: 'done' })
        console.log(`chamado ${ticket.id} triado: ${category}/${priority}`)
      } catch (err) {
        console.log(`falha na triagem do chamado ${ticket.id}: ${err instanceof Error ? err.message : err}`)
        await this.queue.update(ticket.id, { triageStatus: 'failed' })
      }
    }
  }
}

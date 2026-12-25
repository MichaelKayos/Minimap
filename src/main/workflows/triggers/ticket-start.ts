/**
 * Der Anspruch auf das Ticket vor dem Start (workflows/28): Wartet eine Aktivierung auf ein Ticket, reserviert sie es,
 * bevor ein Vorkommnis aus der Schlange (`deferred.ts`) einen Lauf startet. Hält es schon jemand, startet nichts, und die
 * Aktivierung nennt den Grund.
 */
import type { NotStarted } from '../../../shared/contract/workflow-runs'
import type { Trigger } from '../../../shared/workflows/triggers'
import type { Disposable } from '../../ports/disposable'
import type { ClaimTicket } from '../../ports/ticket-claims'
import type { Deferred } from './deferred'
import type { TriggerSources } from './sources'

type TicketTrigger = Extract<Trigger, { kind: 'ticket' }>

export interface Claiming {
  /** Reserviert das Ticket für einen Auslöser auf `ready-for-agent`. */
  claimTicket: ClaimTicket
}

interface Parts extends Claiming {
  source: Pick<TriggerSources, 'read'>
  changed: (runId: string) => void
}

export function createTicketStarts({ claimTicket, source, changed }: Parts) {
  /**
   * Warum das letzte Ereignis je Workflow keinen Lauf startete. Nur im Speicher: Ein neues Feld in der Ablage machte
   * sie für eine ältere App unlesbar, und nach einem Neustart fehlt nur das Wort.
   */
  const words = new Map<string, NotStarted>()
  function note(id: string, reason?: NotStarted) {
    if (words.get(id) === reason) return
    if (reason) words.set(id, reason)
    else words.delete(id)
    changed('')
  }

  return {
    /** Das Wort für die Ansicht, als Feld der Aktivierung. */
    word(id: string): { notStarted?: NotStarted } {
      const notStarted = words.get(id)
      return notStarted ? { notStarted } : {}
    },
    /** Gestartet, neu eingeschaltet oder ausgeschaltet: Der Grund gilt nicht mehr. Der Aufrufer meldet die Änderung. */
    forget: (id: string) => void words.delete(id),
    /** Ob eine Aktivierung wartet, bis der Status der Sessions bekannt ist. */
    awaitsStatus: () => [...words.values()].includes('unknown'),
    /**
     * Reserviert das Ticket des Vorkommnisses. `wait`: Ob es jemand hält, ist noch
     * offen, das Vorkommnis bleibt. `drop`: Jemand hält es, oder es ist inzwischen nicht mehr bereit.
     */
    async reserve(id: string, trigger: TicketTrigger, item: Deferred): Promise<Disposable | 'wait' | 'drop'> {
      const stamp = await source.read(trigger)
      if (stamp === undefined) return 'wait'
      if (stamp !== item.key) {
        note(id)
        return 'drop'
      }
      const claim = await claimTicket(trigger.path)
      if (!('reason' in claim)) return claim
      note(id, claim.reason)
      return claim.reason === 'unknown' || claim.reason === 'headless' ? 'wait' : 'drop'
    }
  }
}

/**
 * Die Vorkommnisse, für die eine Aktivierung noch keinen Lauf gestartet hat (workflows/74). Sie stehen mit dem Cursor in
 * derselben Ablage: Was wartet, geht mit der App nicht verloren, und was hier gestrichen ist, startet nie wieder.
 */
import type { EngineValues } from '../../../shared/workflows/engine'
import { pullOf } from '../../../shared/workflows/trigger-events'
import type { Trigger } from '../../../shared/workflows/triggers'
import type { Update } from './events'
import type { Activation } from './storage'

export type Deferred = NonNullable<Activation['deferred']>[number]

/**
 * Mehr wartet nicht; danach setzt die Aktivierung aus, statt etwas fallen zu lassen. Ein offener Pull Request zählt nicht
 * mit: Er steht nur einmal da und verfällt, wenn er schließt. So viele, wie offen sind, dürfen auf einen anderen Rechner oder
 * auf einen freien Platz warten. Ebenso wenig zählt, was während einer Fastlane dazukam (workflows/88).
 */
const MOST = 100
const counted = ({ pull, held }: Deferred) => !held && (!pull || !!pull.mergedInto)

/** Nur Werte, nie die Nutzlast: Beim Start zählt, was der Auslöser zuordnet. Ohne Ereignis wartet es ab `now`. */
export function deferredOf(event: Update['events'][number], values: EngineValues, now: number): Deferred {
  const pull = event.signal && pullOf(event.signal)
  const { key, lineage, promised } = event
  const at = event.signal?.at ?? now
  return { key, lineage, at, values, ...(pull && { pull }), ...(promised && { promised }) }
}

/**
 * Was nach neuen Vorkommnissen wartet. Je Pull Request bleibt nur das jüngste: Der Lauf liest ohnehin dessen
 * aktuellen Stand; es wartet seit dem ersten. Auch ein Zeitplan und eine Kurzform mit Stempel meinen den Stand von jetzt; nur zugesagte
 * Nachholtermine bleiben und starten nacheinander, der nächste Termin nach ihnen. `undefined`: zu viele.
 */
export function queued(row: Pick<Activation, 'deferred'>, trigger: Trigger, fresh: Deferred[]): Deferred[] | undefined {
  if (!fresh.length) return row.deferred ?? []
  const each = trigger.kind === 'event' || trigger.kind === 'completion'
  const next = (row.deferred ?? []).filter(({ promised }) => each || promised)
  for (const item of fresh) {
    const older = next.findIndex(({ pull }) => pull && pull.number === item.pull?.number)
    const [before] = older >= 0 ? next.splice(older, 1) : []
    next.push(before ? { ...item, at: before.at } : item)
  }
  // Ein Zeitplan sagt bis zu 100 Termine auf einmal zu (`limit`); daneben ist noch Platz für die nächsten.
  return next.filter(counted).length <= (each ? MOST : 2 * MOST) ? next : undefined
}

export const without = (row: Pick<Activation, 'deferred'>, item: Deferred) =>
  (row.deferred ?? []).filter(({ key }) => key !== item.key)

/**
 * Konformitätssuite für den Port `EventJournal` (erweiterungen/15, ADR 0027):
 * was jedes Journal zusagt, der Adapter mit Dateien (`fileEventJournal` in
 * `src/main/adapters/event-journal/`) wie der Ersatz `memoryJournal` aus
 * `tests/fakes/event-journal.ts`. Eine Umsetzung bringt eine Fabrik mit, die
 * ein leeres Journal öffnet; die Zeit eines Ereignisses ist sein `at`.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { eventIdOf } from '../../src/shared/brands'
import type { CoreEvent } from '../../src/shared/contract/events'
import { JOURNAL_PAGE } from '../../src/shared/contract/events/since'
import type { EventJournal } from '../../src/main/ports/event-journal'

const DAY = 24 * 60 * 60 * 1000
/** 17. Dezember 2026, 10 Uhr UTC. */
const START = Date.UTC(2026, 11, 17, 10)

/** Ein eigenes Ereignis einer Erweiterung (erweiterungen/16): `ext.<id>.<was-geschah>`, Nutzlast aus Wörtern. */
export function ownJournalEvent(boot: string, n: number, owner = 'zaehler'): CoreEvent {
  return { name: `ext.${owner}.gezaehlt`, id: eventIdOf(boot, n), at: START, payload: { art: 'offen' } }
}

/** Das `n`-te Ereignis des Starts `boot`, zur Zeit `at`. */
export function journalEvent(boot: string, n: number, at = START): CoreEvent {
  return { name: 'session.ended', id: eventIdOf(boot, n), at, payload: { sessionId: `s${n}`, kind: 'cli' } }
}

export function eventJournalConformance(name: string, open: () => Promise<EventJournal> | EventJournal): void {
  describe(`EventJournal: ${name}`, () => {
    const opened: EventJournal[] = []
    afterEach(() => {
      for (const journal of opened.splice(0)) journal.dispose()
    })
    async function journal(): Promise<EventJournal> {
      const created = await open()
      opened.push(created)
      return created
    }

    it('liefert ab einem Cursor die Ereignisse danach, in der Reihenfolge', async () => {
      const subject = await journal()
      const events = [journalEvent('a1', 1), journalEvent('a1', 2), journalEvent('a1', 3)]
      for (const event of events) subject.deliver(event)

      expect(await subject.since(events[0]!.id)).toEqual({ events: events.slice(1), more: false })
      expect(await subject.since(events[2]!.id)).toEqual({ events: [], more: false })
    })

    it('liest über Starts hinweg: der Cursor eines früheren Starts gilt weiter', async () => {
      const subject = await journal()
      const before = journalEvent('a1', 7)
      const after = [journalEvent('b2', 1), journalEvent('b2', 2)]
      for (const event of [before, ...after]) subject.deliver(event)

      expect(await subject.since(before.id)).toEqual({ events: after, more: false })
    })

    it('ohne Cursor liest es ab dem ältesten Ereignis, das es hält (architecture/126)', async () => {
      const store = await journal()
      expect(await store.since(undefined)).toEqual({ events: [], more: false })
      store.deliver(journalEvent('b1', 1))
      store.deliver(journalEvent('b1', 2))
      const read = await store.since(undefined)
      expect('events' in read && read.events.map(({ id }) => id)).toEqual(['b1:1', 'b1:2'])
    })

    it('ein unbekannter Cursor liefert expired', async () => {
      const subject = await journal()
      subject.deliver(journalEvent('a1', 1))

      expect(await subject.since(eventIdOf('a1', 9))).toEqual({ reason: 'expired' })
      expect(await subject.since(eventIdOf('zz', 1))).toEqual({ reason: 'expired' })
    })

    it('ein leeres Journal kennt keinen Cursor', async () => {
      const subject = await journal()

      expect(await subject.since(eventIdOf('a1', 1))).toEqual({ reason: 'expired' })
    })

    it('hält höchstens 7 Tage: Älteres fällt weg, sein Cursor liefert expired', async () => {
      const subject = await journal()
      const old = journalEvent('a1', 1, START)
      const kept = journalEvent('a1', 2, START + DAY)
      const now = [journalEvent('a1', 3, START + 7 * DAY), journalEvent('a1', 4, START + 7 * DAY + 1)]
      for (const event of [old, kept, ...now]) subject.deliver(event)

      expect(await subject.since(old.id)).toEqual({ reason: 'expired' })
      expect(await subject.since(kept.id)).toEqual({ events: now, more: false })
    })

    it(`gibt höchstens ${JOURNAL_PAGE} Ereignisse auf einmal, mit more; der Rest folgt ab dem letzten`, async () => {
      const subject = await journal()
      const events = Array.from({ length: JOURNAL_PAGE + 2 }, (_, index) => journalEvent('c', index + 1))
      for (const event of events) subject.deliver(event)

      const first = await subject.since(events[0]!.id)
      if ('reason' in first) throw new Error(first.reason)
      expect(first.more).toBe(true)
      expect(first.events).toEqual(events.slice(1, JOURNAL_PAGE + 1))

      const rest = await subject.since(first.events.at(-1)!.id)
      expect(rest).toEqual({ events: events.slice(JOURNAL_PAGE + 1), more: false })
    })

    it('hält eigene Ereignisse ext.<id>.* wie die des Kerns (erweiterungen/16)', async () => {
      const subject = await journal()
      const events = [journalEvent('a1', 1), ownJournalEvent('a1', 2), journalEvent('a1', 3)]
      for (const event of events) subject.deliver(event)

      expect(await subject.since(events[0]!.id)).toEqual({ events: events.slice(1), more: false })
    })

    it('mit keep liefert es nur, was keep will; ein Cursor auf ein ausgelassenes Ereignis gilt weiter', async () => {
      const subject = await journal()
      const gone = ownJournalEvent('a1', 2, 'entfernt')
      const events = [journalEvent('a1', 1), gone, ownJournalEvent('a1', 3), journalEvent('a1', 4)]
      for (const event of events) subject.deliver(event)
      const keep = (event: CoreEvent) => !event.name.startsWith('ext.entfernt.')

      expect(await subject.since(events[0]!.id, keep)).toEqual({ events: [events[2], events[3]], more: false })
      expect(await subject.since(gone.id, keep)).toEqual({ events: [events[2], events[3]], more: false })
    })

    it(`zählt für die Seite von ${JOURNAL_PAGE} nur, was keep will`, async () => {
      const subject = await journal()
      const skipped = Array.from({ length: JOURNAL_PAGE + 5 }, (_, index) =>
        ownJournalEvent('d', index + 2, 'entfernt')
      )
      const events = [journalEvent('d', 1), ...skipped, journalEvent('d', JOURNAL_PAGE + 7)]
      for (const event of events) subject.deliver(event)

      const read = await subject.since(events[0]!.id, (event) => !event.name.startsWith('ext.'))
      expect(read).toEqual({ events: [events.at(-1)], more: false })
    })
  })
}

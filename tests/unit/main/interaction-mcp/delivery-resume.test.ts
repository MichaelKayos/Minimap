// Zustellung wiederaufnehmen (agent-driven-interactions/08, Q28) mit Provider-Doubles: Ohne Push und ohne
// Erlaubnis bleibt ein Auftrag ausstehend und nichts startet. Ein neuer Lauf startet nur mit gültiger
// Erlaubnis, höchstens einmal je Session, und nie, solange ein Lauf an der Seite wartet.
import { describe, expect, it, vi } from 'vitest'
import { createDeliveryResume, followDeliveries } from '@src/main/interaction-mcp'
import { NO_REACH, type InteractionReach } from '@src/main/ports/interaction-reach'
import type { DeliveryStatus, OutstandingDelivery } from '@src/shared/interactions/delivery'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { sessionA, sessionB } from './harness'

const ENV = '/projekt'
const delivery = (id: string, status: DeliveryStatus, sessionId = sessionA): OutstandingDelivery => ({
  interactionId: interactionIdFrom(id)!,
  eventId: eventIdFrom(`e-${id}`)!,
  sequence: 1,
  kind: 'answer',
  sessionId,
  attempts: status === 'offered' ? 1 : 0,
  status
})

const log = { error: vi.fn() }

function reach(overrides: Partial<InteractionReach> = {}) {
  const startRun = vi.fn((_environment: string, _session: string) => Promise.resolve(true))
  const double: InteractionReach = { permitsRun: () => false, startRun, ...overrides }
  return { ...double, startRun }
}

describe('Zustellung wiederaufnehmen', () => {
  it('ohne Push und ohne Erlaubnis bleibt jeder Auftrag ausstehend, nichts startet', async () => {
    const start = vi.spyOn(NO_REACH, 'startRun')
    const resume = createDeliveryResume({
      deliveries: () => [delivery('i1', 'outstanding'), delivery('i2', 'offered')],
      reach: NO_REACH,
      log
    })
    expect((await resume.resume(ENV)).map((item) => item.step)).toEqual(['outstanding', 'outstanding'])
    expect(start).not.toHaveBeenCalled()
  })

  it('startet mit Erlaubnis einen Lauf je Session, auch für mehrere Aufträge', async () => {
    const double = reach({ permitsRun: () => true })
    const resume = createDeliveryResume({
      deliveries: () => [
        delivery('i1', 'outstanding'),
        delivery('i2', 'outstanding'),
        delivery('i3', 'offered', sessionB)
      ],
      reach: double,
      log
    })
    expect((await resume.resume(ENV)).map((item) => item.step)).toEqual(['start-run', 'none', 'start-run'])
    expect(double.startRun.mock.calls).toEqual([
      [ENV, sessionA],
      [ENV, sessionB]
    ])
  })

  it('fragt die Erlaubnis je Session und startet nichts, solange ein Lauf an der Seite wartet', async () => {
    const permitsRun = vi.fn((_environment: string, sessionId: string) => sessionId === sessionB)
    const double = reach({ permitsRun })
    const resume = createDeliveryResume({
      deliveries: () => [delivery('i1', 'outstanding'), delivery('i2', 'waiting', sessionB)],
      reach: double,
      log
    })
    expect((await resume.resume(ENV)).map((item) => item.step)).toEqual(['outstanding', 'none'])
    expect(double.startRun).not.toHaveBeenCalled()
  })

  it('stellt aktiv zu, wo der Provider das kann; ein Fehler bleibt im Protokoll', async () => {
    const push = vi.fn(() => Promise.reject(new Error('weg')))
    const resume = createDeliveryResume({
      deliveries: () => [delivery('i1', 'outstanding')],
      reach: reach({ push }),
      log
    })
    expect((await resume.resume(ENV)).map((item) => item.step)).toEqual(['push'])
    expect(push).toHaveBeenCalledWith(ENV, delivery('i1', 'outstanding'))
    expect(log.error).toHaveBeenCalledWith('Antwort aktiv zustellen', expect.any(Error))
  })
})

describe('Zustellung bei Änderungen verfolgen (I11, B17)', () => {
  it('ohne Reichweite meldet sie keinen Abonnenten an und liest keine Aufträge', () => {
    const onChange = vi.fn(() => () => {})
    const deliveries = vi.fn(() => [delivery('i1', 'outstanding')])
    followDeliveries({ deliveries, reach: NO_REACH, log, onChange })
    expect(onChange).not.toHaveBeenCalled()
    expect(deliveries).not.toHaveBeenCalled()
  })

  it('mit Erlaubnis nimmt sie bei jeder Änderung der Umgebung wieder auf', async () => {
    let changed: ((environmentId: string) => void) | undefined
    const off = vi.fn()
    const double = reach({ permitsRun: () => true })
    const stop = followDeliveries({
      deliveries: () => [delivery('i1', 'outstanding')],
      reach: double,
      log,
      onChange: (listener) => {
        changed = listener
        return off
      }
    })
    changed?.(ENV)
    await vi.waitFor(() => expect(double.startRun).toHaveBeenCalledWith(ENV, sessionA))
    stop()
    expect(off).toHaveBeenCalled()
  })
})

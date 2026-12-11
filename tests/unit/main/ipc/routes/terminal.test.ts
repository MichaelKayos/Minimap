/**
 * Die Route „anhängen“ mit echten Geschwistern: Start, Fortsetzen, Beenden,
 * Umbenennen und die Terminals laufen wie in der App, nur die Ports sind
 * Attrappen (sessions/48). Jeder Fall nennt, wer gerade Zugang zur Session hat.
 */
import { describe, expect, it, vi } from 'vitest'
import { terminal } from '@src/shared/contract/terminal'
import { absolutePath, type SessionId } from '@src/shared/brands'
import type { AttachSessionResult } from '@src/shared/terminal'
import type { Page } from '@src/main/ports/page'
import { aid, sid } from '@tests/fakes/session-id'

import { deferred, ENVIRONMENT, world } from './terminal-route-harness'

/** Die Ergebnisse von `terminal.attach` (sessions/50: Fehler als Ergebnis, nicht als Ausnahme). */
const attached: AttachSessionResult = { ok: true, attached: true }
const notAttached: AttachSessionResult = { ok: true, attached: false }
const elsewhere: AttachSessionResult = {
  ok: false,
  failure: { kind: 'elsewhere', message: 'Die Session läuft nicht im Hintergrund.' }
}

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0

/** Eine Seite, die Ereignisse empfängt. */
function window(destroyed = false): Page & { send: ReturnType<typeof vi.fn> } {
  return { id: ++lastPageId, isDestroyed: () => destroyed, send: vi.fn() } as unknown as Page & {
    send: ReturnType<typeof vi.fn>
  }
}

/** Eindeutige Namen der Sessions, damit eine Meldung den Fall nennt. */
let lastSession = 0
const session = (name: string): SessionId => sid(`${name}-${++lastSession}`)

/** Lässt alles laufen, was schon bereit ist (auch Ketten von Mikrotasks). */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

const id = aid

describe('ein Fenster baut sein Terminal beim Anhängen neu', () => {
  const old = 'bf95abbd-a42c-4a70-912d-e0c5ba17c15c'
  const current = '555b2a25-1a71-4b13-83e4-4d40e5463299'

  it.each([false, true])('widerruft nur das alte Anhängen (neue Prüfung zuerst: %s)', async (newFirst) => {
    const app = world()
    const page = window()
    const sessionId = session('neu-eingehängt')
    const oldCheck = deferred<boolean>()
    const currentCheck = deferred<boolean>()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    app.sessions.sessionInEnvironment.mockReturnValueOnce(oldCheck.promise).mockReturnValueOnce(currentCheck.promise)
    const openingOld = app.attach(sessionId, page, old)
    await vi.waitFor(() => expect(app.sessions.sessionInEnvironment).toHaveBeenCalledOnce())
    app.detachMount(sessionId, page, old)
    const openingCurrent = app.attach(sessionId, page, current)
    await vi.waitFor(() => expect(app.sessions.sessionInEnvironment).toHaveBeenCalledTimes(2))

    const checks = newFirst ? [currentCheck, oldCheck] : [oldCheck, currentCheck]
    for (const check of checks) {
      check.resolve(true)
      await settle()
    }

    const outcomes = await Promise.all([openingOld, openingCurrent])
    expect(outcomes).toEqual([notAttached, attached])
    expect(app.ptys.spawned).toHaveLength(1)
    app.detachMount(sessionId, page, old)
    expect(app.ptys.last().kills).toEqual([])
    app.ptys.last().output('Eingabe bereit')
    await vi.waitFor(() =>
      expect(page.send).toHaveBeenCalledWith(terminal.data.channel, {
        sessionId,
        connection: current,
        data: 'Eingabe bereit'
      })
    )
  })

  it('bestätigt eine zweite Verbindung im selben Fenster nicht als angehängt', async () => {
    const app = world()
    const page = window()
    const sessionId = session('noch-verbunden')
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(sessionId, page, old)).toEqual(attached)

    expect(await app.attach(sessionId, page, current)).toMatchObject({ ok: false, failure: { kind: 'busy' } })
    expect(app.ptys.spawned).toHaveLength(1)
    expect(app.ptys.last().kills).toEqual([])
  })
})

describe('die kurze ID für `claude attach`', () => {
  it('nimmt sie in fester Reihenfolge: Fortsetzen, Start, Liste, frische Liste, laufender Job', async () => {
    const app = world()
    const page = window()

    const resumed = session('fortgesetzt')
    await app.resume(page, resumed).found({ running: false, stoppedAttachId: id('vom-fortsetzen') })
    // Die Liste nennt eine andere: Die aus dem Fortsetzen geht vor.
    app.sessions.listedNow.mockResolvedValue({ attachId: id('aus-der-liste') })
    expect(await app.attach(resumed, page)).toEqual(attached)
    expect(app.attachedWith()).toBe('vom-fortsetzen')

    const fresh = session('neu')
    await app.start(page).finish(fresh, 'vom-start')
    expect(await app.attach(fresh, page)).toEqual(attached)
    expect(app.attachedWith()).toBe('vom-start')

    expect(await app.attach(session('gelistet'), page)).toEqual(attached)
    expect(app.attachedWith()).toBe('aus-der-liste')

    app.sessions.listedNow.mockResolvedValue(undefined)
    app.sessions.listedAfresh.mockResolvedValue({ attachId: id('frisch') })
    expect(await app.attach(session('frisch'), page)).toEqual(attached)
    expect(app.attachedWith()).toBe('frisch')

    app.sessions.listedAfresh.mockResolvedValue(undefined)
    app.liveJobAttachId.mockResolvedValue(id('vom-job'))
    expect(await app.attach(session('job'), page)).toEqual(attached)
    expect(app.attachedWith()).toBe('vom-job')
  })

  it('startet im Ordner der Umgebung des Fensters', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(session('s'), window())).toEqual(attached)
    expect(app.ptys.last().request).toMatchObject({ cwd: ENVIRONMENT, args: ['attach', 'kurz'] })
  })

  it('meldet „elsewhere“ ohne kurze ID (Feinschliff 17) und gibt das eigene Fortsetzen frei', async () => {
    const app = world()
    const page = window()
    const sessionId = session('ohne-id')
    // Fortgesetzt, aber sie lief schon im Hintergrund: Die kurze ID kommt aus der Liste.
    await app.resume(page, sessionId).found({ running: true, location: 'background' })
    expect(await app.attach(sessionId, page)).toEqual({
      ok: false,
      failure: { kind: 'elsewhere', message: 'Die Session läuft nicht im Hintergrund.' }
    })
    expect(app.ptys.spawned).toHaveLength(0)
    // Nicht mehr reserviert: Ein anderes Fenster darf jetzt anhängen.
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(sessionId, window())).toEqual(attached)
  })

  it('meldet „elsewhere“, wenn das Fenster keine Umgebung hat', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    app.registry.environmentOf.mockReturnValue(null)
    expect(await app.attach(session('s'), window())).toEqual(elsewhere)
    expect(app.ptys.spawned).toHaveLength(0)
  })

  it('ist das Fenster beim Warten zugegangen, meldet es „elsewhere“, ohne anzuhängen', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(session('s'), window(true))).toEqual(elsewhere)
    expect(app.registry.environmentOf).not.toHaveBeenCalled()
    expect(app.ptys.spawned).toHaveLength(0)
  })
})

describe('zwei Fenster wollen dieselbe Session', () => {
  it('hängt genau eines an; das andere bekommt false, keinen Fehler', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const sessionId = session('beide')
    const results = await Promise.all([app.attach(sessionId, window()), app.attach(sessionId, window())])
    expect(results).toEqual([attached, notAttached])
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it('ist das eigene Fenster schon Besitzer, bleibt es bei einem Terminal', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const page = window()
    const sessionId = session('eigen')
    expect(await app.attach(sessionId, page)).toEqual(attached)
    expect(await app.attach(sessionId, page)).toEqual(attached)
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it('ist sie in einem anderen Fenster offen, ist das auch ohne kurze ID kein Fehler, sondern false', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValueOnce({ attachId: id('kurz') })
    const sessionId = session('dort')
    expect(await app.attach(sessionId, window())).toEqual(attached)
    expect(await app.attach(sessionId, window())).toEqual(notAttached)
  })
})

describe('Start in einem anderen Fenster (sessions/46)', () => {
  it('wartet auf den Start in derselben Umgebung; dessen neue Session hängt nur sein Fenster an', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    // Auch wenn die Liste sie einer anderen Umgebung zuordnet: Das eigene Fenster hat sie gestartet.
    app.sessions.sessionInEnvironment.mockResolvedValue(false)
    const starter = window()
    const asking = window()
    const fresh = session('neu')
    const start = app.start(starter)
    const waiting = app.attach(fresh, asking)
    await settle()
    expect(app.sessions.listedNow).not.toHaveBeenCalled()
    await start.finish(fresh, 'vom-start')
    expect(await waiting).toEqual(notAttached)
    expect(await app.attach(fresh, starter)).toEqual(attached)
    expect(app.attachedWith()).toBe('vom-start')
  })

  it('wartet auch auf einen Start in einem Unterordner der Umgebung', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const start = app.start(window(), absolutePath(`${ENVIRONMENT}/unter`))
    const waiting = app.attach(session('alt'), window())
    await settle()
    expect(app.sessions.listedNow).not.toHaveBeenCalled()
    await start.finish(session('neu'), 'unten')
    expect(await waiting).toEqual(attached)
  })

  it('wartet nicht auf einen Start in einer fremden Umgebung', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const start = app.start(window(), absolutePath('/anderswo'))
    expect(await app.attach(session('hier'), window())).toEqual(attached)
    await start.finish(session('dort'), 'dort')
  })

  it('wartet nicht auf einen eigenen Start', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const page = window()
    const start = app.start(page)
    expect(await app.attach(session('alt'), page)).toEqual(attached)
    await start.finish(session('neu'), 'neu')
  })
})

describe('Anhängen während Beenden, Fortsetzen und Umbenennen', () => {
  it('wartet, bis das Beenden zu Ende ist, und fragt erst danach nach der kurzen ID', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const sessionId = session('gestoppt')
    const stop = app.stop(sessionId)
    const waiting = app.attach(sessionId, window())
    await settle()
    expect(app.sessions.listedNow).not.toHaveBeenCalled()
    await stop.finish()
    expect(await waiting).toEqual(attached)
    expect(app.sessions.listedNow).toHaveBeenCalledOnce()
  })

  it('scheitert ein Beenden während der Abfrage, fragt es danach noch einmal', async () => {
    const app = world()
    const sessionId = session('dazwischen')
    let stop: ReturnType<typeof app.stop> | undefined
    app.sessions.listedNow.mockImplementation(async () => {
      stop ??= app.stop(sessionId)
      return { attachId: id('kurz') }
    })
    const waiting = app.attach(sessionId, window())
    await settle()
    expect(app.ptys.spawned).toHaveLength(0)
    await stop!.finish(1)
    expect(await waiting).toEqual(attached)
    expect(app.sessions.listedNow).toHaveBeenCalledTimes(2)
  })

  it('verwirft nach erfolgreichem Beenden einen älteren Versuch aus einer offenen Prüfung', async () => {
    const app = world()
    const asking = window()
    const sessionId = session('prüfung-vor-stopp')
    const checked = deferred<boolean>()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    app.sessions.sessionInEnvironment.mockReturnValueOnce(checked.promise)

    const attaching = app.attach(sessionId, asking)
    await settle()
    expect(app.sessions.sessionInEnvironment).toHaveBeenCalledOnce()
    const stop = app.stop(sessionId)
    await stop.finish()
    checked.resolve(true)
    expect(await attaching).toEqual(notAttached)
    expect(app.ptys.spawned).toHaveLength(0)
    expect(await app.attach(sessionId, asking)).toEqual(attached)
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it.each([true, false])('prüft nach gescheitertem Beenden erneut (alte Prüfung: %s)', async (stale) => {
    const app = world()
    const sessionId = session('prüfung-vor-fehler')
    const checked = deferred<boolean>()
    const fresh = deferred<boolean>()
    app.sessions.listedNow.mockResolvedValueOnce({ attachId: id('alt') }).mockResolvedValueOnce({ attachId: id('neu') })
    app.sessions.sessionInEnvironment.mockReturnValueOnce(checked.promise).mockReturnValueOnce(fresh.promise)

    const attaching = app.attach(sessionId, window())
    await settle()
    const stop = app.stop(sessionId)
    await stop.finish(1)
    await settle()
    expect(app.sessions.sessionInEnvironment).toHaveBeenCalledTimes(2)
    checked.resolve(stale)
    await settle()
    expect(app.ptys.spawned).toHaveLength(0)
    fresh.resolve(true)
    expect(await attaching).toEqual(attached)
    expect(app.ptys.spawned).toHaveLength(1)
    expect(app.attachedWith()).toBe('neu')
  })

  it('setzt ein anderes Fenster die Session fort, wartet es und hängt dann nicht an', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const resuming = window()
    const sessionId = session('fortgesetzt')
    const resume = app.resume(resuming, sessionId)
    const waiting = app.attach(sessionId, window())
    await settle()
    expect(app.ptys.spawned).toHaveLength(0)
    await resume.found({ running: false, stoppedAttachId: id('geweckt') })
    expect(await waiting).toEqual(notAttached)
    expect(await app.attach(sessionId, resuming)).toEqual(attached)
    expect(app.attachedWith()).toBe('geweckt')
  })

  it('wartet auf das Fortsetzen einer anderen Session, damit keine Kopie bleibt', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const resume = app.resume(window(), session('andere'))
    const waiting = app.attach(session('diese'), window())
    await settle()
    expect(app.sessions.listedNow).not.toHaveBeenCalled()
    await resume.found({ running: false, stoppedAttachId: id('andere') })
    expect(await waiting).toEqual(attached)
  })

  it('ein Umbenennen hält das Anhängen nicht auf; danach schreibt es keinen Titel mehr', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const sessionId = session('umbenannt')
    const rename = app.rename(sessionId)
    await settle()
    expect(await app.attach(sessionId, window())).toEqual(attached)
    const result = await rename.answer()
    expect(result).toMatchObject({ ok: false, failure: { kind: 'busy' } })
    expect(rename.writeTitle).not.toHaveBeenCalled()
  })
})

describe('Neuladen mitten im Anhängen (terminal/23)', () => {
  it('startet keine PTY für den alten Seitenaufruf; der neue hängt an', async () => {
    const app = world()
    const page = window()
    const sessionId = session('neu-geladen')
    app.scopes.scopeOf(page)
    // Das Neuladen beendet den Bereich der Seite, das Fenster selbst lebt weiter.
    app.sessions.listedNow.mockImplementationOnce(async () => {
      app.scopes.endScopeOf(page)
      return { attachId: id('kurz') }
    })
    expect(await app.attach(sessionId, page)).toEqual(notAttached)
    expect(app.ptys.spawned).toHaveLength(0)
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(sessionId, page)).toEqual(attached)
  })

  it('gibt eine neue Session frei, die das Fenster vor dem Neuladen gestartet hat', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const starter = window()
    const fresh = session('neu')
    await app.start(starter).finish(fresh, 'vom-start')
    app.scopes.endScopeOf(starter)
    expect(await app.attach(fresh, window())).toEqual(attached)
    expect(app.attachedWith()).toBe('kurz')
  })
})

describe('`/clear`: das alte `attach` endet erst (terminal/28)', () => {
  it('hängt die neue ID erst an, wenn das alte `attach` zu Ende ist', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const page = window()
    const before = session('vorher')
    const after = session('nachher')
    expect(await app.attach(before, page)).toEqual(attached)
    const old = app.ptys.last()
    app.detach(before, page, after)
    const waiting = app.attach(after, page)
    await settle()
    expect(app.ptys.spawned).toHaveLength(1)
    old.exit()
    expect(await waiting).toEqual(attached)
    expect(app.ptys.spawned).toHaveLength(2)
  })
})

describe('nur Sessions der eigenen Umgebung (Nachlauf 01)', () => {
  it('hängt eine Session aus einem anderen Ordner nicht an', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    app.sessions.sessionInEnvironment.mockResolvedValue(false)
    const sessionId = session('fremd')
    expect(await app.attach(sessionId, window())).toEqual(elsewhere)
    expect(app.sessions.sessionInEnvironment).toHaveBeenCalledWith(ENVIRONMENT, sessionId)
    expect(app.ptys.spawned).toHaveLength(0)
  })

  it('fragt nicht nach, wenn dieses Fenster die Session eben gestartet oder fortgesetzt hat', async () => {
    const app = world()
    app.sessions.sessionInEnvironment.mockResolvedValue(false)
    const page = window()
    const fresh = session('neu')
    await app.start(page).finish(fresh, 'vom-start')
    expect(await app.attach(fresh, page)).toEqual(attached)
    const resumed = session('fortgesetzt')
    await app.resume(page, resumed).found({ running: false, stoppedAttachId: id('vom-fortsetzen') })
    expect(await app.attach(resumed, page)).toEqual(attached)
    expect(app.sessions.sessionInEnvironment).not.toHaveBeenCalled()
  })

  it('holt kein anderes Fenster nach vorn für eine Session außerhalb der eigenen Umgebung', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const owner = window()
    const sessionId = session('fremd')
    expect(await app.attach(sessionId, owner)).toEqual(attached)
    app.sessions.sessionInEnvironment.mockResolvedValue(false)
    expect(await app.showElsewhere(sessionId, window())).toBe(false)
    expect(app.registry.focusPage).not.toHaveBeenCalled()
    expect(owner.send).not.toHaveBeenCalledWith(terminal.show.channel, sessionId)
  })
})

describe('Session in einem anderen Fenster zeigen', () => {
  it('holt das andere Fenster nach vorn und lässt es die Session zeigen', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const owner = window()
    const sessionId = session('dort')
    expect(await app.attach(sessionId, owner)).toEqual(attached)
    expect(await app.showElsewhere(sessionId, window())).toBe(true)
    expect(app.registry.focusPage).toHaveBeenCalledWith(owner.id)
    expect(owner.send).toHaveBeenCalledWith(terminal.show.channel, sessionId)
  })

  it('tut nichts, wenn die Session nirgends oder im fragenden Fenster offen ist', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const asking = window()
    const sessionId = session('hier')
    expect(await app.showElsewhere(sessionId, asking)).toBe(false)
    expect(await app.attach(sessionId, asking)).toEqual(attached)
    expect(await app.showElsewhere(sessionId, asking)).toBe(false)
    expect(app.registry.focusPage).not.toHaveBeenCalled()
  })
})

import { describe, expect, it } from 'vitest'
import { SETTLE_MS } from '@src/shared/autopilot/watch'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'

describe('Ein Wächter je Ordner (Q10, Q27)', () => {
  it('startet ein Ticket einmal, auch wenn der Ordner in zwei Fenstern offen ist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open(1)
    w.open(2)
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('lebt, solange eines der Fenster offen ist, danach holt er nichts mehr', async () => {
    const w = world()
    w.configure({ on: true })
    w.open(1)
    w.open(2)
    await settled()
    w.close(1)
    w.board.tickets = [ticket('01')]
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    w.succeed('01')
    await settled()
    w.close(2)
    w.idle('01')
    w.board.tickets = [...w.board.tickets, ticket('02')]
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('meldet den Stand jedem Fenster des Ordners', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open(1)
    // Ausgeschaltet liest er nur mit offenem Dialog (Q47).
    w.dialog(true)
    await settled()
    expect(w.published.at(-1)).toMatchObject({ known: true, on: false, pickable: [{ ticket: path('01') }] })
  })
})

describe('Erst alles kennen, dann holen', () => {
  it('startet nichts, solange die Worktrees nicht gemeldet sind', async () => {
    const w = world()
    w.known.worktrees = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(w.published.at(-1)).toMatchObject({ known: false, on: true })
    w.known.worktrees = true
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('startet nichts, solange der Status der Sessions nicht bekannt ist', async () => {
    const w = world()
    w.known.sessions = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
  })
})

describe('Gleichzeitigkeit (Q8)', () => {
  it('holt ab Werk eins zur Zeit; erst wenn die Session nicht mehr läuft, das nächste', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    w.succeed('01')
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    w.idle('01')
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })

  it('zählt eine laufende Session ohne Kennzeichen im Worktree eines Fehlstarts mit launched als belegt', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    // `claude --bg` lief doch: Die Session ist ohne „automatisch“ im Worktree gelistet, das Ticket in „Bauen“.
    w.sessions.push(session({ id: 'spaet', status: 'running', location: 'background', worktree: '/wt/f-01' }))
    w.board.tickets = [ticket('01', { stage: 'build' }), ticket('02')]
    w.fail('01', 'start-failed', { launched: true })
    await settled()
    w.tick(1_000)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.published.at(-1)!.running).toBe(1)
  })

  it('holt bis zur eingestellten Zahl zugleich', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02'), ticket('03')]
    w.configure({ on: true, concurrency: 2 })
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })

  it('startet ein gerade gestartetes Ticket nicht noch einmal, solange das Board es noch in „Bereit“ zeigt', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true, concurrency: 2 })
    w.open()
    await settled()
    // Der Start gelingt, aber weder Worktree noch Session sind schon gemeldet; Git kennt den Worktree.
    w.hidden.push(worktreeOf('01'))
    const one = w.pending.shift()!
    one.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })

  it('gibt Modell, Effort, Modus und Vorlagen aus der Konfiguration an den Start', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true, model: 'opus', effort: 'high', permissionMode: 'plan', templates: { 'auto-ticket': 'x' } })
    w.open()
    await settled()
    expect(w.pending[0]!.settings).toEqual({
      selection: { hash: w.board.tickets[0]!.hash, eligible: expect.any(Function) },
      templates: { 'auto-ticket': 'x' },
      trigger: 'ready',
      model: 'opus',
      effort: 'high',
      permissionMode: 'plan'
    })
  })
})

describe('Ausschalten (Q20)', () => {
  it('holt aus nichts, auch wenn Tickets abholbar sind', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
  })

  it('holt nach dem Ausschalten nichts Neues; die laufende Session bleibt', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.succeed('01')
    w.configure({ on: false })
    w.idle('01')
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.sessions[0]).toMatchObject({ status: 'free' })
  })
})

describe('Anhalten nach 3 Fehlstarts (Q14)', () => {
  async function threeFailures() {
    const w = world()
    w.board.tickets = ['01', '02', '03', '04'].map((number) => ticket(number))
    w.configure({ on: true })
    w.open()
    for (const number of ['01', '02', '03']) {
      await settled()
      w.fail(number)
    }
    await settled()
    return w
  }

  it('nimmt nach einem Fehlstart das nächste Ticket, nach dem dritten hält er an, mit Grund', async () => {
    const w = await threeFailures()
    expect(started(w.start)).toEqual([path('01'), path('02'), path('03')])
    expect(w.published.at(-1)).toMatchObject({ paused: { reason: 'start-failures' }, on: true })
  })

  it('zeigt die gescheiterten Tickets als hängengeblieben mit Ursache, Zeit und Ausgabe (Q33)', async () => {
    const w = await threeFailures()
    expect(w.published.at(-1)!.stuck.map(({ ticket: one, failed }) => [one, failed?.reason, failed?.output])).toEqual([
      [path('01'), 'start-failed', 'start-failed bei 01'],
      [path('02'), 'start-failed', 'start-failed bei 02'],
      [path('03'), 'start-failed', 'start-failed bei 03']
    ])
  })

  it('startet ein gescheitertes Ticket nie selbst, obwohl es mit Worktree in „Bereit“ steht (Q13, Q24)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('merkt sich einen Fehlstart auch außerhalb der Auswahl und startet ihn nach erneuter Auswahl nicht (Q57)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    // Spätere Lesungen: Der Fehlstart ist älter als das, was die Warteschlange sieht.
    w.tick(10)
    w.configure({ on: true, scope: { kind: 'picked', features: ['g'], epics: [] } })
    await settled()
    const stuck = (): unknown => w.published.at(-1)!.stuck.map(({ ticket: one, failed }) => [one, failed?.reason])
    expect(stuck()).toEqual([[path('01'), 'start-failed']])
    w.tick(10)
    w.configure({ on: true })
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(stuck()).toEqual([[path('01'), 'start-failed']])
  })

  it('„Erneut starten“ startet einen Fehlstart auch außerhalb der Auswahl (Q57)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.tick(10)
    w.configure({ on: true, scope: { kind: 'picked', features: ['g'], epics: [] } })
    await settled()
    void w.autopilot.retry(ENV, path('01'))
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })

  it('„Fortsetzen“ hebt das Anhalten auf, und er holt das nächste Ticket', async () => {
    const w = await threeFailures()
    w.autopilot.resume(ENV)
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02'), path('03'), path('04')])
    expect(w.published.at(-1)!.paused).toBeUndefined()
  })
})

describe('Erneut starten (Q36)', () => {
  it('startet genau dieses Ticket sofort, auch wenn der Autopilot aus ist', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.open()
    await settled()
    const retried = w.autopilot.retry(ENV, path('02'))
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    w.succeed('02')
    expect(await retried).toEqual({ sessionId: sid('s-02') })
  })

  it('startet auch, wenn angehalten und alle Plätze belegt sind, zählt nicht und hebt das Anhalten nicht auf', async () => {
    const w = world()
    w.board.tickets = ['01', '02', '03', '04', '05'].map((number) => ticket(number))
    w.configure({ on: true })
    w.open()
    await settled()
    w.succeed('01')
    w.idle('01')
    w.refresh()
    for (const number of ['02', '03', '04']) {
      await settled()
      w.fail(number)
    }
    await settled()
    // Angehalten; die Session von 01 läuft wieder und belegt den einen Platz.
    w.sessions[0]!.status = 'running'
    w.refresh()
    await settled()
    const retried = w.autopilot.retry(ENV, path('02'))
    await settled()
    w.fail('02')
    expect(await retried).toEqual({ reason: 'start-failed' })
    await settled()
    expect(w.published.at(-1)).toMatchObject({ paused: { reason: 'start-failures' } })
    w.autopilot.resume(ENV)
    w.idle('01')
    w.refresh()
    await settled()
    // Nach „Fortsetzen“ ist die Reihe leer: Ein einziger weiterer Fehlstart hält nicht an.
    w.fail('05')
    await settled()
    expect(w.published.at(-1)!.paused).toBeUndefined()
  })

  it('startet ein Ticket nicht zweimal, solange sein Start läuft', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    void w.autopilot.retry(ENV, path('01'))
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'starting' })
    expect(w.start).toHaveBeenCalledOnce()
  })

  it('startet kein zweites Mal neben einem gerade gelungenen Start, dessen Session noch nicht gelistet ist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    // Gelungen, die Kopie steht in „Bauen“ und Git meldet den Worktree; die Session ist noch nicht gelistet.
    w.board.tickets = [ticket('01', { stage: 'build' })]
    w.worktrees.push(worktreeOf('01'))
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    expect(w.published.at(-1)!.stuck).toEqual([])
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'starting' })
    expect(w.start).toHaveBeenCalledOnce()
  })

  it('startet nicht neben einer Session, die im Worktree arbeitet; neben einer freien schon', async () => {
    const w = world()
    w.board.tickets = [ticket('01', { stage: 'build' })]
    w.worktrees.push(worktreeOf('01'))
    w.sessions.push(session({ id: 'alt', status: 'needs-you', location: 'background', worktree: '/wt/f-01' }))
    w.open()
    w.dialog(true)
    await settled()
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'working' })
    expect(w.start).not.toHaveBeenCalled()
    w.sessions[0]!.status = 'free'
    w.refresh()
    await settled()
    expect(w.published.at(-1)!.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01' }])
    void w.autopilot.retry(ENV, path('01'))
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('bereitet nach „Vorbereitung gescheitert“ den Worktree noch einmal vor', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01', 'prepare-failed')
    await settled()
    void w.autopilot.retry(ENV, path('01'))
    await settled()
    expect(w.pending[0]!.settings).toMatchObject({ prepare: true })
  })
})

describe('Fehlstart, bevor Git den neuen Worktree meldet', () => {
  it('startet das Ticket nicht noch einmal, auch wenn die Worktrees ihn noch nicht melden', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01', 'prepare-failed', { listed: false })
    await settled()
    w.tick(1_000)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    // Erst gemeldet, dann aufgeräumt (Q37): Git bestätigt es frisch, wieder abholbar.
    w.worktrees.push(worktreeOf('01'))
    w.refresh()
    await settled()
    w.tick(1_000)
    w.worktrees.length = 0
    w.hidden.length = 0
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })

  it('startet es nicht still neu, wenn die Worktrees ihn länger als die Frist nicht melden, Git ihn aber kennt (Q13)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01', 'prepare-failed', { listed: false })
    await settled()
    w.tick(SETTLE_MS * 3)
    w.refresh()
    await settled()
    w.tick(SETTLE_MS * 3)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.autopilot.stateOf(ENV).stuck).toEqual([expect.objectContaining({ ticket: path('01') })])
  })
})

describe('Wecker für Fristen (statt Abfrage)', () => {
  it('liest nach Ablauf von „gerade gestartet“ neu, auch wenn sonst nichts meldet', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    // Gelungen, aber die Warteschlange sieht das Ticket nie als beansprucht; Git kennt den Worktree.
    w.hidden.push(worktreeOf('01'))
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    const wake = w.wakes.findLast((one) => !one.cancelled)!
    expect(wake.ms).toBe(SETTLE_MS)
    w.tick(SETTLE_MS)
    wake.run()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })

  it('sagt den Wecker ab, wenn das letzte Fenster schließt', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    expect(w.wakes.length).toBeGreaterThan(0)
    w.close()
    expect(w.wakes.every((one) => one.cancelled)).toBe(true)
  })
})

describe('Ordner verschieden geschrieben (folderKey)', () => {
  it('kennt unter Windows denselben Ordner auch in anderer Schreibweise', async () => {
    const w = world(undefined, 'win32')
    w.open()
    w.dialog(true)
    await settled()
    expect(w.autopilot.stateOf(absolutePath('/REPO')).known).toBe(true)
  })

  it('unterscheidet unter Linux die Schreibweise (testing/64)', async () => {
    const w = world(undefined, 'posix')
    w.open()
    w.dialog(true)
    await settled()
    expect(w.autopilot.stateOf(absolutePath('/REPO')).known).toBe(false)
    expect(w.autopilot.stateOf(absolutePath('/repo')).known).toBe(true)
  })
})

describe('Ohne Fenster der Umgebung', () => {
  it('versucht einen Start ohne Fenster nicht gleich wieder', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.pending.shift()!.finish({ reason: 'no-window' })
    await settled()
    expect(w.start).toHaveBeenCalledOnce()
  })
})

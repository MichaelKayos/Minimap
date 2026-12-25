import { describe, expect, it } from 'vitest'
import { createFreezer, type FreezeEffects } from '@src/renderer/src/browser/freeze'

function effects(answer: Awaited<ReturnType<FreezeEffects['freeze']>> = { frozenId: 'f1', jpeg: new Uint8Array([1]) }) {
  const log: string[] = []
  let release: (() => void) | undefined
  const gate = { hold: false }
  const fx: FreezeEffects = {
    freeze: (tabId) => {
      log.push(`freeze ${tabId}`)
      return gate.hold
        ? new Promise((done) => {
            release = () => done(answer)
          })
        : Promise.resolve(answer)
    },
    hide: (tabId, frozenId) => void log.push(`hide ${tabId} ${frozenId}`),
    thaw: (tabId) => void log.push(`thaw ${tabId}`),
    conceal: (tabId) => void log.push(`conceal ${tabId}`),
    reveal: (tabId) => void log.push(`reveal ${tabId}`),
    show: (image) => void log.push(image ? 'bild' : 'bild weg'),
    frame: async () => void log.push('frame')
  }
  return { fx, log, gate, release: () => release?.() }
}

describe('Einfrieren unter einer Fläche der App', () => {
  it('friert ein, malt das Bild, verbirgt; taut auf und nimmt das Bild zwei Frames später weg', async () => {
    const { fx, log } = effects()
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    expect(log).toEqual(['freeze t1', 'bild', 'frame', 'hide t1 f1'])
    await freezer.uncover()
    expect(log.slice(4)).toEqual(['thaw t1', 'frame', 'frame', 'bild weg'])
  })

  it('verbirgt die View ohne Bild, wenn die Aufnahme abgewiesen wird, und setzt sie danach zurück', async () => {
    const { fx, log } = effects({ reason: 'busy' })
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    await freezer.uncover()
    expect(log).toEqual(['freeze t1', 'conceal t1', 'reveal t1'])
  })

  it('taut gleich wieder auf, wenn die Fläche vor der Aufnahme schließt', async () => {
    const { fx, log, gate, release } = effects()
    gate.hold = true
    const freezer = createFreezer(fx)
    const covering = freezer.cover('t1')
    await freezer.uncover()
    release()
    await covering
    expect(log).toEqual(['freeze t1', 'thaw t1'])
    expect(freezer.covered).toBe(false)
  })

  it('friert nur einmal ein, solange die Fläche liegt', async () => {
    const { fx, log } = effects()
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    await freezer.cover('t1')
    expect(log.filter((entry) => entry.startsWith('freeze'))).toHaveLength(1)
  })

  it('bleibt eingefroren, wenn die Fläche schließt und vor der Aufnahme wieder aufgeht', async () => {
    const { fx, log, gate, release } = effects()
    gate.hold = true
    const freezer = createFreezer(fx)
    const covering = freezer.cover('t1')
    await freezer.uncover()
    void freezer.cover('t1')
    release()
    await covering
    expect(log).toEqual(['freeze t1', 'bild', 'frame', 'hide t1 f1'])
    expect(freezer.covered).toBe(true)
  })

  it('taut den alten Tab auf und friert den neuen ein, wenn der Tab unter der Fläche wechselt', async () => {
    const { fx, log } = effects()
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    await freezer.cover('t2')
    expect(log.slice(4)).toEqual(['thaw t1', 'freeze t2', 'bild', 'frame', 'hide t2 f1'])
  })
})

describe('Neu einfrieren', () => {
  it('schließt die Fläche, während neu eingefroren wird, bleibt die Seite aufgetaut und ohne Bild', async () => {
    const { fx, log } = effects()
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    const renewing = freezer.renew('t1')
    await freezer.uncover()
    await renewing
    expect(log.slice(4)).toEqual(['thaw t1', 'frame', 'frame', 'bild weg'])
    expect(freezer.covered).toBe(false)
  })

  it('liegt die Fläche noch, kommt ein neues Bild', async () => {
    const { fx, log } = effects()
    const freezer = createFreezer(fx)
    await freezer.cover('t1')
    await freezer.renew('t1')
    expect(log.slice(4)).toEqual(['thaw t1', 'frame', 'frame', 'freeze t1', 'bild', 'frame', 'hide t1 f1'])
  })
})

/** Jede Aufnahme wartet, bis der Test sie mit einer Antwort freigibt. */
function heldEffects() {
  const log: string[] = []
  const waiting: { tabId: string; done: (answer: Awaited<ReturnType<FreezeEffects['freeze']>>) => void }[] = []
  const fx: FreezeEffects = {
    freeze: (tabId) => {
      log.push(`freeze ${tabId}`)
      return new Promise((done) => void waiting.push({ tabId, done }))
    },
    hide: (tabId, frozenId) => void log.push(`hide ${tabId} ${frozenId}`),
    thaw: (tabId) => void log.push(`thaw ${tabId}`),
    conceal: (tabId) => void log.push(`conceal ${tabId}`),
    reveal: (tabId) => void log.push(`reveal ${tabId}`),
    show: (image) => void log.push(image ? 'bild' : 'bild weg'),
    frame: async () => void log.push('frame')
  }
  const answer = async (tabId: string, frozen: Awaited<ReturnType<FreezeEffects['freeze']>>) => {
    const index = waiting.findIndex((one) => one.tabId === tabId)
    const [one] = waiting.splice(index, 1)
    one?.done(frozen)
    for (let tick = 0; tick < 10; tick++) await Promise.resolve()
  }
  return { fx, log, answer }
}

const shot = (frozenId: string) => ({ frozenId, jpeg: new Uint8Array([1]) })

describe('Einfrieren beim schnellen Wechsel der Tabs', () => {
  it('taut einen abgelösten Tab auf, wenn seine Aufnahme nach dem Wechsel doch kommt', async () => {
    const { fx, log, answer } = heldEffects()
    const freezer = createFreezer(fx)
    void freezer.cover('t1')
    void freezer.cover('t2')
    await answer('t1', shot('f1'))
    expect(log).toContain('thaw t1')
    await answer('t2', shot('f2'))
    expect(log.slice(-3)).toEqual(['bild', 'frame', 'hide t2 f2'])
  })

  it('übernimmt die noch laufende Aufnahme, wenn der Tab vor ihrer Antwort wieder vorne ist', async () => {
    const { fx, log, answer } = heldEffects()
    const freezer = createFreezer(fx)
    void freezer.cover('t1')
    void freezer.cover('t2')
    void freezer.cover('t1')
    await answer('t1', shot('f1'))
    await answer('t2', shot('f2'))
    expect(log.filter((entry) => entry === 'freeze t1')).toHaveLength(1)
    expect(log).not.toContain('thaw t1')
    expect(log).toContain('hide t1 f1')
    expect(log).toContain('thaw t2')
    expect(freezer.covered).toBe(true)
  })

  it('nimmt das Bild des alten Tabs weg, wenn die Aufnahme des neuen abgewiesen wird', async () => {
    const { fx, log, answer } = heldEffects()
    const freezer = createFreezer(fx)
    void freezer.cover('t1')
    await answer('t1', shot('f1'))
    void freezer.cover('t2')
    await answer('t2', { reason: 'busy' })
    expect(log.slice(-2)).toEqual(['conceal t2', 'bild weg'])
  })

  it('nimmt das Bild weg, wenn die Fläche schließt, bevor die Aufnahme des neuen Tabs kommt', async () => {
    const { fx, log, answer } = heldEffects()
    const freezer = createFreezer(fx)
    void freezer.cover('t1')
    await answer('t1', shot('f1'))
    void freezer.cover('t2')
    await freezer.uncover()
    await answer('t2', shot('f2'))
    expect(log.slice(-4)).toEqual(['thaw t2', 'frame', 'frame', 'bild weg'])
    expect(freezer.covered).toBe(false)
  })

  it('lädt die Seite während der Aufnahme fertig, kommt danach ein neues Bild, auch wenn die erste scheitert', async () => {
    const { fx, log, answer } = heldEffects()
    const freezer = createFreezer(fx)
    void freezer.cover('t1')
    void freezer.renew('t1')
    await answer('t1', { reason: 'hidden' })
    await answer('t1', shot('f2'))
    expect(log).toEqual([
      'freeze t1',
      'conceal t1',
      'reveal t1',
      'frame',
      'frame',
      'freeze t1',
      'bild',
      'frame',
      'hide t1 f2'
    ])
  })
})

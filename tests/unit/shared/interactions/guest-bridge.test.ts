import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import {
  BRIDGE_BINDING,
  GUEST_SDK_SOURCE,
  guestSdkSource,
  readGuestMessage,
  withGuestSdk
} from '@src/shared/interactions/guest-bridge'

const text = (value: unknown) => JSON.stringify(value)
const selection = { questionId: 'q1', optionIds: ['a', 'b'] }

/** Das SDK in einem leeren globalen Objekt, mit einer Bindung, die mitschreibt, und Zeitgebern von Hand. */
function sdkWith(binding: boolean, source = GUEST_SDK_SOURCE, extra: Record<string, unknown> = {}) {
  const sent: string[] = []
  const timers: (() => void)[] = []
  const bind = () => void (context[BRIDGE_BINDING] = (message: string) => void sent.push(message))
  const context: Record<string, unknown> = { setTimeout: (run: () => void) => void timers.push(run), ...extra }
  if (binding) bind()
  runInNewContext(source, context)
  const tick = () => timers.splice(0).forEach((run) => run())
  return {
    sent,
    bind,
    tick,
    timers,
    minimap: context['minimap'] as Record<string, (value: unknown) => unknown> | undefined
  }
}

describe('Nachrichten aus dem Gast (vertrag.md „SDK im Gast“)', () => {
  it('liest eine Auswahl und einen Vorschlag zur Folgeaktion', () => {
    expect(readGuestMessage(text({ v: 1, kind: 'selection', selection }))).toEqual({ kind: 'selection', ...selection })
    expect(readGuestMessage(text({ v: 1, kind: 'request', request: { action: 'refine', variant: 'side' } }))).toEqual({
      kind: 'request',
      action: 'refine',
      data: { variant: 'side' }
    })
  })

  it('kennt keine Antwort: answer, submit, confirm und Ereignisse des Vertrags fallen weg', () => {
    for (const kind of ['answer', 'submit', 'confirm', 'custom_answer', 'quiz_result', 'declined', 'closed'])
      expect(readGuestMessage(text({ v: 1, kind, selection, payload: selection })), kind).toBeUndefined()
    expect(readGuestMessage(text({ v: 1, kind: 'selection', selection, confirmed: true }))).toBeUndefined()
    expect(readGuestMessage(text({ v: 1, kind: 'selection', selection: { ...selection, eventId: 'e1' } }))).toBe(
      undefined
    )
  })

  it('verwirft falsche Fassung, fremde Formen, ungültige IDs, Übergröße und Nicht-JSON', () => {
    expect(readGuestMessage(text({ v: 2, kind: 'selection', selection }))).toBeUndefined()
    expect(readGuestMessage(text({ v: 1, kind: 'selection', selection: { questionId: 'q1', optionIds: [] } }))).toBe(
      undefined
    )
    expect(readGuestMessage(text({ v: 1, kind: 'selection', selection: { ...selection, questionId: '../x' } }))).toBe(
      undefined
    )
    expect(readGuestMessage(text({ v: 1, kind: 'request', request: { action: 'x', nested: { a: 1 } } }))).toBe(
      undefined
    )
    expect(readGuestMessage(text({ v: 1, kind: 'request', request: { action: 'x', 'böse key': 1 } }))).toBe(undefined)
    const many = Object.fromEntries(Array.from({ length: 17 }, (_, index) => [`f${index}`, index]))
    expect(readGuestMessage(text({ v: 1, kind: 'request', request: { action: 'x', ...many } }))).toBeUndefined()
    const big = text({ v: 1, kind: 'request', request: { action: 'x', note: 'a'.repeat(1000) } }).padEnd(20_000, ' ')
    expect(readGuestMessage(big)).toBeUndefined()
    for (const raw of ['{', 'null', '[]', '"selection"', 42, undefined])
      expect(readGuestMessage(raw), String(raw)).toBeUndefined()
  })
})

describe('Checkpoint des Gastes (agent-driven-interactions/09)', () => {
  const state = { step: 's2', values: { name: 'Ada', size: 3, tags: ['a', 'b'], ok: true, none: null }, focus: 'name' }

  it('liest Schritt, Formularwerte und Fokusanker als Checkpoint', () => {
    expect(readGuestMessage(text({ v: 1, kind: 'checkpoint', checkpoint: state }))).toEqual({
      kind: 'checkpoint',
      state
    })
    expect(readGuestMessage(text({ v: 1, kind: 'checkpoint', checkpoint: { step: 2 } }))).toEqual({
      kind: 'checkpoint',
      state: { step: 2 }
    })
    expect(readGuestMessage(text({ v: 1, kind: 'checkpoint', checkpoint: {} }))).toEqual({
      kind: 'checkpoint',
      state: {}
    })
  })

  it('verwirft fremde Felder, verschachtelte Werte, ungültige IDs und Übergröße', () => {
    const reject = (checkpoint: unknown) => readGuestMessage(text({ v: 1, kind: 'checkpoint', checkpoint }))
    expect(reject({ ...state, token: 'x' })).toBeUndefined()
    expect(reject({ values: { nested: { a: 1 } } })).toBeUndefined()
    expect(reject({ values: { 'böse key': 1 } })).toBeUndefined()
    expect(reject({ step: '../x' })).toBeUndefined()
    expect(reject({ step: 1.5 })).toBeUndefined()
    // Freie Felder des Vertragsbeispiels gehören unter `values`.
    expect(reject({ step: 2, variant: 'side' })).toBeUndefined()
    expect(reject({ focus: '' })).toBeUndefined()
    const many = Object.fromEntries(Array.from({ length: 65 }, (_, index) => [`f${index}`, index]))
    expect(reject({ values: many })).toBeUndefined()
    expect(reject({ values: { note: 'a'.repeat(9_000) } })).toBeUndefined()
  })
})

describe('Das SDK im Gast', () => {
  it('bietet select, request, saveState, restoreState, response und file, eingefroren; select und request ohne Rückgabe', () => {
    const { sent, minimap } = sdkWith(true)
    expect(Object.keys(Object.getOwnPropertyDescriptors(minimap)).sort()).toEqual([
      'file',
      'request',
      'response',
      'restoreState',
      'saveState',
      'select'
    ])
    expect(Object.isFrozen(minimap)).toBe(true)
    expect(minimap?.['select']?.(selection)).toBeUndefined()
    expect(minimap?.['request']?.({ action: 'refine' })).toBeUndefined()
    expect(sent.map((message) => readGuestMessage(message))).toEqual([
      { kind: 'selection', ...selection },
      { kind: 'request', action: 'refine', data: {} }
    ])
    for (const name of ['submit', 'answer', 'confirm', 'send']) expect(minimap?.[name], name).toBeUndefined()
  })

  it('saveState meldet den Checkpoint; ohne Fokusanker nimmt es das fokussierte Element mit ID', () => {
    const document = { activeElement: { id: 'feld-2' }, readyState: 'complete' }
    const { sent, minimap } = sdkWith(true, GUEST_SDK_SOURCE, { document })
    expect(minimap?.['saveState']?.({ step: 's1', values: { a: 1 } })).toBeUndefined()
    minimap?.['saveState']?.({ step: 's1', focus: 'eigen' })
    expect(sent.map((message) => readGuestMessage(message))).toEqual([
      { kind: 'checkpoint', state: { step: 's1', values: { a: 1 }, focus: 'feld-2' } },
      { kind: 'checkpoint', state: { step: 's1', focus: 'eigen' } }
    ])
  })

  it('restoreState liefert den mitgegebenen Checkpoint, sonst null; der Fokusanker bekommt den Fokus', async () => {
    const focused: string[] = []
    const document = {
      readyState: 'complete',
      activeElement: null,
      getElementById: (id: string) => ({ focus: () => void focused.push(id) })
    }
    const restored = { step: 's3', values: { name: '</script><b>' }, focus: 'name' }
    const { minimap } = sdkWith(true, guestSdkSource(restored), { document })
    await expect(minimap?.['restoreState']?.(undefined)).resolves.toEqual(restored)
    expect(focused).toEqual(['name'])
    const empty = sdkWith(true)
    await expect(empty.minimap?.['restoreState']?.(undefined)).resolves.toBeNull()
    expect(guestSdkSource(restored)).not.toContain('</script')
  })

  it('response gibt die Antwort einer freigegebenen Anfrage als Kopie, sonst not-granted (Ticket 35)', async () => {
    const answer = { ok: true, status: 200, format: 'text', body: '</script><b>', stale: false } as const
    const source = guestSdkSource(undefined, { stand: answer, weg: { ok: false, reason: 'offline' } })
    expect(source).not.toContain('</script')
    const { minimap } = sdkWith(true, source)
    const first = await minimap?.['response']?.('stand')
    expect(first).toEqual(answer)
    expect(first).not.toBe(await minimap?.['response']?.('stand'))
    await expect(minimap?.['response']?.('weg')).resolves.toEqual({ ok: false, reason: 'offline' })
    for (const id of ['erfunden', 'toString', '__proto__', 42]) {
      await expect(minimap?.['response']?.(id), String(id)).resolves.toEqual({ ok: false, reason: 'not-granted' })
    }
    const withAnswer = `<script>${guestSdkSource(undefined, { stand: answer })}</script><p>x</p>`
    expect(withGuestSdk('<p>x</p>', undefined, { stand: answer })).toBe(withAnswer)
  })

  it('file gibt einen freigegebenen Projektinhalt als Kopie, sonst not-granted (Ticket 19)', async () => {
    const ticket = { kind: 'ticket', path: '.scratch/a/issues/19-a.md', text: '# 19\n</script><b>' } as const
    const image = { kind: 'image', path: 'docs/a.png', url: 'minimap-interaction://files/bild' } as const
    const source = guestSdkSource(undefined, undefined, { ticket, bild: image })
    expect(source).not.toContain('</script')
    const { minimap } = sdkWith(true, source)
    const first = await minimap?.['file']?.('ticket')
    expect(first).toEqual({ ok: true, ...ticket })
    expect(first).not.toBe(await minimap?.['file']?.('ticket'))
    await expect(minimap?.['file']?.('bild')).resolves.toEqual({ ok: true, ...image })
    for (const id of ['erfunden', 'toString', '__proto__', 42]) {
      await expect(minimap?.['file']?.(id), String(id)).resolves.toEqual({ ok: false, reason: 'not-granted' })
    }
    const empty = sdkWith(true)
    await expect(empty.minimap?.['file']?.('ticket')).resolves.toEqual({ ok: false, reason: 'not-granted' })
    const withFile = `<script>${guestSdkSource(undefined, undefined, { ticket })}</script><p>x</p>`
    expect(withGuestSdk('<p>x</p>', undefined, undefined, { ticket })).toBe(withFile)
  })

  // Review B34: Eine freigegebene Kopie, die nicht als Text in die Seite kommt, nennt ihren Grund statt not-granted.
  it('file nennt bei einer zu großen oder nicht lesbaren freigegebenen Kopie den Grund', async () => {
    const gross = { kind: 'document', path: 'docs/gross.md', unavailable: 'too-large' } as const
    const kaputt = { kind: 'document', path: 'docs/kaputt.md', unavailable: 'not-text' } as const
    const { minimap } = sdkWith(true, guestSdkSource(undefined, undefined, { gross, kaputt }))
    await expect(minimap?.['file']?.('gross')).resolves.toEqual({ ok: false, reason: 'too-large' })
    await expect(minimap?.['file']?.('kaputt')).resolves.toEqual({ ok: false, reason: 'not-text' })
  })

  it('hält Nachrichten, bis die Bindung kommt, in der Reihenfolge und begrenzt', () => {
    const { minimap, sent, bind, tick, timers } = sdkWith(false)
    for (let index = 0; index < 20; index++) minimap?.['select']?.({ questionId: `q${index}`, optionIds: ['a'] })
    expect(sent).toEqual([])
    expect(timers).toHaveLength(1)
    tick()
    bind()
    tick()
    expect(sent.map((message) => readGuestMessage(message)?.kind)).toEqual(Array(16).fill('selection'))
    expect(readGuestMessage(sent[0])).toMatchObject({ questionId: 'q0' })
  })

  it('gibt ohne Bindung nach einigen Sekunden auf; nichts geht hinaus', () => {
    const { minimap, sent, tick, timers } = sdkWith(false)
    minimap?.['select']?.(selection)
    for (let round = 0; round < 60; round++) tick()
    expect(timers).toEqual([])
    expect(sent).toEqual([])
  })

  it('steht als erstes Skript im HTML, hinter dem Doctype', () => {
    const sdk = `<script>${GUEST_SDK_SOURCE}</script>`
    expect(withGuestSdk('<!DOCTYPE html><p>x</p>')).toBe(`<!DOCTYPE html>${sdk}<p>x</p>`)
    expect(withGuestSdk('\uFEFF  <!doctype html>\n<p>x</p>')).toBe(`\uFEFF  <!doctype html>${sdk}\n<p>x</p>`)
    expect(withGuestSdk('<p>x</p>')).toBe(`${sdk}<p>x</p>`)
    expect(GUEST_SDK_SOURCE).not.toContain('</script')
  })

  it('führt zu keiner Antwort: Brücke und Policy kennen weder Antworten noch Zustellung', () => {
    for (const file of [
      'src/shared/interactions/guest-bridge.ts',
      'src/main/adapters/electron/interaction-bridge.ts',
      'src/main/adapters/electron/interaction-policy.ts'
    ]) {
      const imports = [...readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)].map((match) => match[1])
      expect(
        imports.filter((path) => /responses|delivery|outbox|events|interaction-store/.test(path ?? '')),
        file
      ).toEqual([])
    }
  })
})

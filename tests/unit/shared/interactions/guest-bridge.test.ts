import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { BRIDGE_BINDING, GUEST_SDK_SOURCE, readGuestMessage, withGuestSdk } from '@src/shared/interactions/guest-bridge'

const text = (value: unknown) => JSON.stringify(value)
const selection = { questionId: 'q1', optionIds: ['a', 'b'] }

/** Das SDK in einem leeren globalen Objekt, mit einer Bindung, die mitschreibt, und Zeitgebern von Hand. */
function sdkWith(binding: boolean) {
  const sent: string[] = []
  const timers: (() => void)[] = []
  const bind = () => void (context[BRIDGE_BINDING] = (message: string) => void sent.push(message))
  const context: Record<string, unknown> = { setTimeout: (run: () => void) => void timers.push(run) }
  if (binding) bind()
  runInNewContext(GUEST_SDK_SOURCE, context)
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

describe('Das SDK im Gast', () => {
  it('bietet nur select und request, eingefroren und ohne Rückgabe', () => {
    const { sent, minimap } = sdkWith(true)
    expect(Object.keys(Object.getOwnPropertyDescriptors(minimap)).sort()).toEqual(['request', 'select'])
    expect(Object.isFrozen(minimap)).toBe(true)
    expect(minimap?.['select']?.(selection)).toBeUndefined()
    expect(minimap?.['request']?.({ action: 'refine' })).toBeUndefined()
    expect(sent.map((message) => readGuestMessage(message))).toEqual([
      { kind: 'selection', ...selection },
      { kind: 'request', action: 'refine', data: {} }
    ])
    for (const name of ['submit', 'answer', 'confirm', 'send']) expect(minimap?.[name], name).toBeUndefined()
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

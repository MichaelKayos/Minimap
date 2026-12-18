import { it, expect } from 'vitest'
import { reviewWrite } from '@src/shared/workflow/review-write'
import { defaultConfig } from '@src/shared/workflow/config'
import { ticket } from '@tests/unit/builders'
const config = defaultConfig({ inbox: '', ready: '', build: '', verify: '', closed: '', clarify: '' }, '', '', '')
const current = ticket({ statusText: 'ready-for-agent — geprüft', stage: 'verify' })
const text = '---\nstage: verify\n---\n# 01: Test\n\n**Status:** ready-for-agent — geprüft\n'
const base = { ticket: current, text, config, language: 'de' as const, facts: {} }
it('schließt trotz fehlender Kriterien nach menschlicher Bestätigung und erhält die Statuszeile', () => {
  const result = reviewWrite(base, { kind: 'review', action: { kind: 'accept' }, date: '2026-12-15', notes: [] })
  expect(result).toMatchObject({ text: expect.stringContaining('**Status:** resolved') })
  expect(result).toMatchObject({ text: expect.stringContaining('resolved_from: "ready-for-agent — geprüft"') })
})
it('schreibt den letzten Rückgabeauftrag mit Alt- und Neuzeilen in einem Schritt und lässt den Status bestehen', () => {
  const note = {
    id: 'a',
    version: 1,
    kind: 'draft',
    status: 'open',
    revision: 'head',
    text: 'Falsch',
    anchor: { kind: 'lines', path: 'x.ts', start: 2, end: 2, text: 'x', side: 'old' }
  } as const
  const result = reviewWrite(base, {
    kind: 'review',
    action: { kind: 'return', task: 'Beheben', selected: ['a', 'b'] },
    date: '2026-12-15',
    notes: [note, { ...note, id: 'b', anchor: { ...note.anchor, side: 'new' } }]
  })
  if (!('text' in result)) throw Error(result.refused)
  for (const label of [
    'stage: build',
    '**Status:** ready-for-agent — geprüft',
    '## Comments',
    '2026-12-15',
    'Beheben',
    'x.ts:2 (alt) — Falsch · a@1',
    'x.ts:2 (neu) — Falsch · b@1'
  ])
    expect(result.text).toContain(label)
})

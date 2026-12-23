// agent-driven-interactions/63: Wo ein Hinweis sitzt, wie `dev_feedback` ihn dem Agenten zeigt. Ohne Ziel und
// Bereich oder in einem neueren Format bleibt die Markierung ungeklärt; nie Eingaben oder Inhalte der Seite.
import { describe, expect, it } from 'vitest'
import { feedbackOf } from '@src/shared/studio/dev-feedback'
import type { NoteEntry } from '@src/shared/studio/note'

const base = {
  kind: 'editable' as const,
  file: 'an-01m9j631vryj1t0001.md',
  version: 'v1',
  id: 'an-01m9j631vryj1t0001',
  prototype: 'pr-01m9fht620fjwa6c2v',
  createdAt: '2026-12-20T10:00:00.000Z',
  revision: 1,
  route: '/kunden',
  viewport: { width: 390, height: 844 },
  review: 'open' as const,
  comment: 'Knopf größer'
}

describe('Anker eines Hinweises (agent-driven-interactions/63)', () => {
  it('Elementziele nennen nur Rolle, Name und Projektschlüssel; Pfad, Box und Klassen bleiben in der App', () => {
    const entry: NoteEntry = {
      ...base,
      targets: [
        { role: 'button', name: 'Speichern', testId: 'save', classes: ['primary'], path: 'main > button' },
        { role: 'link', name: 'Zurück', box: { x: 1, y: 2, width: 3, height: 4 } }
      ]
    }
    expect(feedbackOf(entry, 'dv-1', 2)).toEqual({
      note: base.id,
      view: 'dv-1',
      version: 2,
      route: '/kunden',
      width: 390,
      anchor: {
        kind: 'elements',
        targets: [
          { role: 'button', name: 'Speichern', testId: 'save' },
          { role: 'link', name: 'Zurück' }
        ]
      },
      text: 'Knopf größer'
    })
  })

  it('ein Bereich bleibt ein Bereich im Viewport der Markierung', () => {
    const entry: NoteEntry = { ...base, area: { x: 10, y: 20, width: 30, height: 40 } }
    expect(feedbackOf(entry, 'dv-1', 1).anchor).toEqual({ kind: 'area', area: { x: 10, y: 20, width: 30, height: 40 } })
  })

  it('ohne Ziel und Bereich (Datei von Hand) und mit leerer Zielliste: ungeklärt', () => {
    expect(feedbackOf(base, 'dv-1', 1).anchor).toEqual({ kind: 'unclear' })
    expect(feedbackOf({ ...base, targets: [] }, 'dv-1', 1).anchor).toEqual({ kind: 'unclear' })
  })

  it('eine neuere Fassung der Datei: ungeklärt, ohne Breite, mit dem lesbaren Kommentar', () => {
    const newer: NoteEntry = { kind: 'newer', file: base.file, version: 'v9', schemaVersion: 99, comment: 'Neu' }
    expect(feedbackOf(newer, 'dv-1', 3)).toEqual({
      note: base.file,
      view: 'dv-1',
      version: 3,
      route: '',
      width: 0,
      anchor: { kind: 'unclear' },
      text: 'Neu'
    })
  })
})

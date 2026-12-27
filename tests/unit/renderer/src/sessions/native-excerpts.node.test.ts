import { describe, expect, it } from 'vitest'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import { excerptDraft, excerptsOf } from '@src/renderer/src/sessions/native-excerpts'

const rows: NativeRow[] = [
  { kind: 'user', id: 'u1', text: 'Die Git-Leiste soll in den Seitenbereich.' },
  { kind: 'assistant', id: 'a1', text: 'Entscheidung: Seitenbereich rechts.', state: 'streaming' },
  { kind: 'user', id: 'u2', text: '   ' },
  { kind: 'assistant', id: 'a2', text: 'Verworfen: eigenes Fenster.', state: 'done' }
]

describe('Gesprächsauszüge (Ticket 59)', () => {
  it('bietet nur Nachrichten mit Text an, laufende Antworten mit ihrem Text aus der Zeile', () => {
    expect(excerptsOf(rows)).toEqual([
      { id: 'u1', kind: 'user', text: 'Die Git-Leiste soll in den Seitenbereich.' },
      { id: 'a1', kind: 'assistant', text: 'Entscheidung: Seitenbereich rechts.' },
      { id: 'a2', kind: 'assistant', text: 'Verworfen: eigenes Fenster.' }
    ])
  })

  it('übernimmt nur ausdrücklich gewählte Auszüge, in der Reihenfolge des Gesprächs', () => {
    const all = excerptsOf(rows)
    expect(excerptDraft(all, ['a2', 'u1'])).toBe(
      'Die Git-Leiste soll in den Seitenbereich.\n\nVerworfen: eigenes Fenster.'
    )
  })

  it('ohne Auswahl entsteht kein Entwurf', () => {
    expect(excerptDraft(excerptsOf(rows), [])).toBe('')
  })
})

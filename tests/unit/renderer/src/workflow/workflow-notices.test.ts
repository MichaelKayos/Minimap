import { describe, expect, it } from 'vitest'
import {
  commentItems,
  noticeTone,
  numberedSteps,
  showsNotices
} from '../../../../../src/renderer/src/workflow/workflow-notices'

describe('noticeTone (workflow-board/26)', () => {
  it('unterscheidet einen Eingabehinweis von einem Fehler beim Speichern', () => {
    // „nicht in diesem Ordner“ bleibt stehen wie ein Fehler, ist aber keiner.
    expect(noticeTone({ error: true, hint: true })).toBe('hint')
    // „Speichern gescheitert“
    expect(noticeTone({ error: true })).toBe('error')
    expect(noticeTone({ error: false })).toBe('success')
  })
})

describe('showsNotices (workflow-board/27)', () => {
  it('zeigt keinen leeren Kasten für einen Konflikt an einem anderen Ticket', () => {
    expect(showsNotices({ ticketPath: 'a/03.md', conflictPath: 'a/02.md', failedLinks: 0 })).toBe(false)
  })

  it('zeigt den Kasten für eine Meldung, den eigenen Konflikt oder eine gescheiterte Verknüpfung', () => {
    expect(showsNotices({ ticketPath: 'a/03.md', notice: { text: 'x' }, failedLinks: 0 })).toBe(true)
    expect(showsNotices({ ticketPath: 'a/02.md', conflictPath: 'a/02.md', failedLinks: 0 })).toBe(true)
    expect(showsNotices({ ticketPath: 'a/03.md', failedLinks: 1 })).toBe(true)
  })
})

describe('numberedSteps', () => {
  it('liest eine nummerierte Liste als Schritte', () => {
    expect(numberedSteps('1. Feature öffnen\n2) Ticket wählen\n   mit Enter\n3. Prüfen')).toEqual([
      'Feature öffnen',
      'Ticket wählen mit Enter',
      'Prüfen'
    ])
  })

  it('lässt anderen Text stehen', () => {
    expect(numberedSteps('Erst öffnen, dann prüfen.')).toBeUndefined()
    expect(numberedSteps('1. Öffnen\nDann prüfen.')).toBeUndefined()
    expect(numberedSteps('')).toBeUndefined()
  })
})

describe('commentItems', () => {
  it('trennt Aufzählungspunkte, eingerückte Zeilen gehören dazu', () => {
    expect(commentItems('- Eins\n  weiter\n- Zwei\n')).toEqual(['Eins\nweiter', 'Zwei'])
  })

  it('nimmt ohne Aufzählung die Absätze', () => {
    expect(commentItems('Von außen.\n\nNoch etwas.')).toEqual(['Von außen.', 'Noch etwas.'])
    expect(commentItems('  \n')).toEqual([])
  })
})

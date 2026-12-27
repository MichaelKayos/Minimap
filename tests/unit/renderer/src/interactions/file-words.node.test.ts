// Ticket 10, Kriterium 2 (gebaut in 09): Stand als Wort und Aktionen je angefragter Datei im Rahmen.
import { describe, expect, it } from 'vitest'
import type { FileAccessItem } from '@src/shared/interactions/file-access'
import { fileChoicesOf, fileWordOf } from '@src/renderer/src/interactions/file-words'

const file = (part: Partial<FileAccessItem>): FileAccessItem => ({
  id: 'daten',
  path: 'daten/liste.csv',
  purpose: 'Tabelle zeigen',
  decision: 'ask',
  target: 'ok',
  ...part
})

describe('Datei im Rahmen', () => {
  it('offen und kopierbar: ablehnen, einmal oder bis Widerruf', () => {
    expect(fileWordOf(file({}))).toBe('ask')
    expect(fileChoicesOf(file({}))).toEqual(['deny', 'once', 'interaction'])
  })

  it('entschieden: das Wort der Entscheidung und nur Widerrufen', () => {
    for (const decision of ['deny', 'once', 'interaction'] as const) {
      expect(fileWordOf(file({ decision }))).toBe(decision)
      expect(fileChoicesOf(file({ decision }))).toEqual(['revoke'])
    }
  })

  it('nicht kopierbar: nennt den Grund und bietet keine Freigabe', () => {
    for (const target of ['outside', 'missing', 'too-large'] as const) {
      expect(fileWordOf(file({ target }))).toBe(target)
      expect(fileChoicesOf(file({ target }))).toEqual([])
    }
    expect(fileChoicesOf(file({ target: 'missing', decision: 'once' }))).toEqual(['revoke'])
  })
})

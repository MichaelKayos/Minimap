import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { CompactionRecord } from '@src/shared/sessions/native-compaction'
import { compactionLine, compactionStatus, recentCompactions } from '@src/renderer/src/sessions/native-compaction-view'

const words = messagesFor('de').nativeCompaction
const record = (fields: Partial<CompactionRecord>) =>
  ({ id: 'c', trigger: 'provider', state: 'completed', at: 1, ...fields }) as CompactionRecord

describe('Anzeige der nativen Verdichtung', () => {
  it('nennt die Sperre als Wort und ohne Fähigkeit die fehlende Verdichtung', () => {
    expect(compactionStatus(undefined, words)).toBeUndefined()
    expect(compactionStatus('unsupported', words)).toBe('Native Verdichtung nicht verfügbar')
    expect(compactionStatus('running', words)).toBe('Verdichtung gesperrt · Arbeit läuft')
    expect(compactionStatus('observer', words)).toBe('Verdichtung gesperrt · Beobachterzugriff')
    expect(compactionStatus('decision', words)).toBe('Verdichtung gesperrt · Offene Entscheidung')
    expect(compactionStatus('unclear', words)).toBe(
      'Verdichtung gesperrt · Ergebnis unklar · Keine automatische Wiederholung'
    )
  })

  it('zeigt Zeitpunkt, Herkunft, Ausgang und Werte; eine fehlende Folgemessung ist unbekannt', () => {
    const before = { used: 910, limit: 1000, origin: 'reported' as const }
    expect(compactionLine(record({ before }), words, () => 'Jetzt')).toBe(
      'Jetzt · Anbieter · Abgeschlossen · 91 % → Unbekannt'
    )
    const after = { used: 120, limit: 1000, origin: 'reported' as const }
    expect(compactionLine(record({ trigger: 'requested', after }), words, () => 'Jetzt')).toBe(
      'Jetzt · Auftrag · Abgeschlossen · Unbekannt → 12 %'
    )
  })

  it('rechnet aus einer Schätzung keinen Prozentwert (S-47)', () => {
    const before = { used: 910, limit: 1000, origin: 'estimated' as const }
    expect(compactionLine(record({ before }), words, () => 'Jetzt')).toBe(
      'Jetzt · Anbieter · Abgeschlossen · Geschätzt → Unbekannt'
    )
    expect(compactionLine(record({ before: { used: 910, limit: 1000 } }), words, () => 'Jetzt')).toBe(
      'Jetzt · Anbieter · Abgeschlossen · Unbekannt → Unbekannt'
    )
  })

  it('nennt bei unklarem Ausgang, dass nichts automatisch wiederholt wird (S-53)', () => {
    expect(compactionLine(record({ state: 'uncertain' }), words, () => 'Jetzt')).toBe(
      'Jetzt · Anbieter · Ausgang unklar · Keine automatische Wiederholung · Unbekannt → Unbekannt'
    )
    expect(compactionLine(record({ state: 'failed' }), words, () => 'Jetzt')).not.toContain('Wiederholung')
  })

  it('zeigt die jüngsten Einträge zuerst', () => {
    const log = ['a', 'b', 'c'].map((id) => record({ id }))
    expect(recentCompactions(log, 2).map((item) => item.id)).toEqual(['c', 'b'])
  })
})

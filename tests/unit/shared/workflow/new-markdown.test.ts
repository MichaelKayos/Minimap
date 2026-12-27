import { describe, expect, it } from 'vitest'
import { featureInfo, readTicket, splitMarkdown } from '@src/shared/workflow/markdown'
import { featureMarkdown, folderSlug, ticketMarkdown } from '@src/shared/workflow/new-markdown'
import { entryPath } from '@src/shared/brands'

describe('Neue Dateien', () => {
  it('schreibt die Abschnitte eines Bugs vor die Kriterien und entschärft, was das Board lesen würde', () => {
    const text = ticketMarkdown({
      number: '05',
      title: 'Absturz',
      type: 'bug',
      description: 'Die App\nstürzt ab.',
      status: 'needs-triage',
      criteriaHeading: 'Abnahmekriterien',
      criteria: ['Ein Test stellt den Fehler nach.'],
      sections: [
        { heading: 'Was passiert', body: 'Die App\r\nstürzt ab.' },
        { heading: 'Was passieren sollte', body: '  ' },
        {
          heading: 'Schritte zum Nachstellen',
          body: '1. Öffnen\n- [ ] kein Kriterium\n**Status:** resolved\n## Comments\n\n\n\n2. Klicken'
        }
      ]
    })
    expect(text).toContain('## Was passiert\n\nDie App\nstürzt ab.\n\n## Schritte zum Nachstellen\n\n1. Öffnen\n')
    // Leere Abschnitte fallen weg, mehrere Leerzeilen werden eine.
    expect(text).not.toContain('Was passieren sollte')
    expect(text).toContain('\n\n2. Klicken\n\n## Abnahmekriterien')
    expect(text.indexOf('## Schritte zum Nachstellen')).toBeLessThan(text.indexOf('## Abnahmekriterien'))
    expect(readTicket(entryPath('r/f/issues/05-absturz.md'), text, 'h')).toMatchObject({
      type: 'bug',
      status: 'needs-triage',
      description: 'Die App stürzt ab.',
      criteria: [{ label: 'Ein Test stellt den Fehler nach.', checked: false }]
    })
  })

  it('schreibt Beschreibung, Typ und Status eines Bugs als Zeilen im Format des Trackers', () => {
    const text = ticketMarkdown({
      number: '06',
      title: 'Absturz',
      type: 'bug',
      description: 'Die App stürzt ab.',
      status: 'needs-triage',
      criteriaHeading: 'Abnahmekriterien'
    })
    expect(text).toContain(
      '# 06: Absturz\n\n**What to build:** Die App stürzt ab.\n\n**Type:** bug\n\n**Status:** needs-triage\n'
    )
  })

  it('schreibt ein Ticket, das sich selbst wieder liest', () => {
    const text = ticketMarkdown({
      number: '04',
      title: 'Spalten *ändern*',
      type: 'task',
      description: 'Mehrere\nZeilen',
      status: 'needs-triage',
      criteriaHeading: 'Abnahmekriterien'
    })
    expect(readTicket(entryPath('r/f/issues/04-spalten.md'), text, 'h')).toMatchObject({
      title: 'Spalten \\*ändern\\*',
      description: 'Mehrere Zeilen',
      status: 'needs-triage',
      type: 'task'
    })
  })

  it('schreibt eine spec.md mit Name und Beschreibung', () => {
    const text = featureMarkdown('Mein "Feature"', 'Kurz gesagt.', 'Tickets')
    expect(featureInfo('mein-feature', text)).toEqual({
      title: 'Mein "Feature"',
      description: 'Kurz gesagt.',
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: [],
      autopilot: false,
      fastlane: false
    })
    expect(splitMarkdown(text).body).toContain('# Mein "Feature"')
    // Die Beschreibung steht nur im Frontmatter.
    expect(splitMarkdown(text).body).not.toContain('Kurz gesagt.')
  })

  it('macht aus einem Namen einen Ordnernamen', () => {
    expect(folderSlug('Größere Übersicht für Ärger!')).toBe('groessere-uebersicht-fuer-aerger')
    expect(folderSlug('  --Café--  ')).toBe('cafe')
  })
})

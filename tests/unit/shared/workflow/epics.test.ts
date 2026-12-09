import { describe, expect, it } from 'vitest'
import {
  featureEpic,
  featureSpecMarkdown,
  newEpicId,
  setSpecEpic,
  unlistedEpicIds
} from '../../../../src/shared/workflow/epics'
import { featureInfo } from '../../../../src/shared/workflow/markdown'
import { feature } from '../../builders'

const epics = [
  { id: 'farm-und-wirtschaft', title: 'Farm und Wirtschaft', description: 'Felder und Handel.' },
  { id: 'welt', title: 'Welt', description: '' }
]

describe('Epic eines Features aus spec.md (workflow-board/48)', () => {
  it('liest epic: aus der Frontmatter, mit und ohne Anführungszeichen', () => {
    expect(featureInfo('a', '---\ntitle: A\nepic: "farm-und-wirtschaft"\n---\n# A\n').epic).toBe('farm-und-wirtschaft')
    expect(featureInfo('a', '---\nepic: welt\n---\n').epic).toBe('welt')
  })

  it('hat ohne die Zeile oder ohne spec.md kein Epic', () => {
    expect(featureInfo('a', '---\ntitle: A\n---\n# A\n').epic).toBe('')
    expect(featureInfo('a', undefined).epic).toBe('')
    // Nur die Frontmatter zählt, nicht der Text.
    expect(featureInfo('a', '# A\n\nepic: welt\n').epic).toBe('')
  })
})

describe('featureEpic: eingetragen, nicht eingetragen oder keins', () => {
  it('löst die ID über epics auf', () => {
    expect(featureEpic(feature({ epic: 'welt' }), epics)).toEqual({ kind: 'listed', epic: epics[1] })
    expect(featureEpic(feature({ epic: '' }), epics)).toBeUndefined()
  })

  it('zeigt ein Epic ohne Eintrag als nicht eingetragen: ID ohne Titel, nicht still ohne Epic', () => {
    expect(featureEpic(feature({ epic: 'unbekannt' }), epics)).toEqual({ kind: 'unlisted', id: 'unbekannt' })
    expect(featureEpic(feature({ epic: 'welt' }), [])).toEqual({ kind: 'unlisted', id: 'welt' })
  })

  it('nennt die nicht eingetragenen IDs je einmal, alphabetisch', () => {
    const features = [
      feature({ epic: 'zoo' }),
      feature({ epic: 'welt' }),
      feature({ epic: 'acker' }),
      feature({ epic: 'zoo' }),
      feature()
    ]
    expect(unlistedEpicIds(features, epics)).toEqual(['acker', 'zoo'])
  })
})

describe('newEpicId: ID aus dem Titel', () => {
  it('macht aus dem Titel eine ID, Umlaute ausgeschrieben', () => {
    expect(newEpicId('Farm und Wirtschaft', [])).toBe('farm-und-wirtschaft')
    expect(newEpicId('Größe & Übersicht für Bäume', [])).toBe('groesse-uebersicht-fuer-baeume')
    expect(newEpicId('Café Élan', [])).toBe('cafe-elan')
  })

  it('hängt bei Kollision -2, -3 … an', () => {
    expect(newEpicId('Welt', ['welt'])).toBe('welt-2')
    expect(newEpicId('Welt', new Set(['welt', 'welt-2']))).toBe('welt-3')
  })

  it('bleibt höchstens 40 Zeichen lang, auch mit Zusatz, und heißt ohne verwertbares Zeichen epic', () => {
    const long = 'Ein sehr langer Titel für ein Epic mit vielen Wörtern'
    const first = newEpicId(long, [])
    expect(first.length).toBeLessThanOrEqual(40)
    const second = newEpicId(long, [first])
    expect(second).toMatch(/-2$/)
    expect(second.length).toBeLessThanOrEqual(40)
    expect(second).not.toMatch(/--/)
    expect(newEpicId('!!!', [])).toBe('epic')
    expect(newEpicId('???', ['epic'])).toBe('epic-2')
  })
})

describe('setSpecEpic: nur die Zeile epic: ändert sich', () => {
  const spec = '---\ntitle: "Wege"\ndescription: "Pfade."\nstatus: active\n---\n\n# Wege\n\nText.\n'

  it('setzt die Zeile in Anführungszeichen und lässt den Rest stehen', () => {
    const set = setSpecEpic(spec, 'farm-und-wirtschaft')
    expect(set).toBe(
      '---\ntitle: "Wege"\ndescription: "Pfade."\nstatus: active\nepic: "farm-und-wirtschaft"\n---\n\n# Wege\n\nText.\n'
    )
    expect(featureInfo('wege', set).epic).toBe('farm-und-wirtschaft')
    // Ein anderes Epic ersetzt die Zeile an ihrer Stelle.
    expect(setSpecEpic(set, 'welt')).toBe(set.replace('epic: "farm-und-wirtschaft"', 'epic: "welt"'))
  })

  it('entfernt die Zeile wieder, der Text ist danach wie vorher, auch mit CRLF', () => {
    expect(setSpecEpic(setSpecEpic(spec, 'welt'), undefined)).toBe(spec)
    const crlf = spec.replace(/\n/g, '\r\n')
    const set = setSpecEpic(crlf, 'welt')
    expect(set).toContain('epic: "welt"\r\n')
    expect(setSpecEpic(set, '')).toBe(crlf)
    expect(setSpecEpic(spec, undefined)).toBe(spec)
  })

  it('legt bei einer spec.md ohne Frontmatter eine an', () => {
    expect(setSpecEpic('# Wege\n', 'welt')).toBe('---\nepic: "welt"\n---\n\n# Wege\n')
  })
})

describe('featureSpecMarkdown: eine neue spec.md mit Epic', () => {
  it('schreibt Titel, Beschreibung und Epic in die Frontmatter', () => {
    const text = featureSpecMarkdown({
      title: 'Wege',
      description: 'Pfade im Dorf.',
      epic: 'welt',
      ticketsHeading: 'Tickets'
    })
    expect(text.startsWith('---\ntitle: "Wege"\ndescription: "Pfade im Dorf."\nepic: "welt"\n---\n')).toBe(true)
    expect(featureInfo('wege', text)).toMatchObject({ title: 'Wege', description: 'Pfade im Dorf.', epic: 'welt' })
    expect(featureSpecMarkdown({ title: 'Wege', description: '', ticketsHeading: 'Tickets' })).not.toContain('epic:')
  })
})

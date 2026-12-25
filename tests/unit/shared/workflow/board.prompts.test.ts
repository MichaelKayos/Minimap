import { describe, expect, it } from 'vitest'
import { canMove, isReviewColumn, moveRefusal, sessionMove, triageLimit } from '@src/shared/workflow/board'
import {
  defaultTemplates,
  migrateColumnColors,
  missingPlaceholders,
  moveColumn,
  normalizeConfig
} from '@src/shared/workflow/config'
import { columnColors } from '@src/shared/workflow/model'
import { relativePath } from '@src/shared/workflow/paths'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts, sessionPhase } from '@src/shared/workflow/prompt'
import { entryPath } from '@src/shared/brands'
import { boardSessionPrompt, config, featureSessionPrompt, sessionPrompt, ticket } from './board.testutil'

describe('Pfade und erste Nachricht', () => {
  it.each([
    ['.scratch', '.scratch'],
    ['./docs\\features/', 'docs/features'],
    ['../x', undefined],
    ['/etc', undefined],
    ['C:/x', undefined],
    ['a//b', undefined],
    ['con', undefined],
    ['a/b.', undefined],
    ['', undefined]
  ])('%s', (input, expected) => expect(relativePath(input)).toBe(expected))

  it('kennt {{ticket}} als Pfad des Tickets, wie {{datei}}', () => {
    const feature = {
      id: 'f',
      path: entryPath('.scratch/f'),
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: [],
      specHash: '',
      autopilot: false,
      fastlane: false
    }
    expect(sessionPrompt(ticket('02'), feature, { ...config, prompt: '{{ticket}}|{{datei}}' }, 'de')).toBe(
      '.scratch/f/issues/02-t.md|.scratch/f/issues/02-t.md'
    )
  })

  it('füllt die Vorlage mit Ticket, Spezifikation, Referenzen und Auftrag', () => {
    const t = ticket('02', { type: 'research', references: ['docs/a.md'] })
    const feature = {
      id: 'f',
      path: entryPath('.scratch/f'),
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: [],
      specHash: '',
      autopilot: false,
      fastlane: false
    }
    expect(sessionPrompt(t, feature, config, 'de')).toBe(
      'P .scratch/f/issues/02-t.md .scratch/f/spec.md Dateireferenzen:\n- docs/a.md\n\nRecherchiere die Frage anhand von Primärquellen. Halte Befunde und offene Punkte im Ticket fest. {{unbekannt}}'
    )
    expect(sessionPrompt(ticket('02'), { ...feature, hasSpec: false }, config, 'en')).toContain(
      'the feature documentation'
    )
  })

  it('verlangt in der Triage keine Umsetzung: Erst der Status, dann der Typ', () => {
    const feature = {
      id: 'f',
      path: entryPath('.scratch/f'),
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: [],
      specHash: '',
      autopilot: false,
      fastlane: false
    }
    const real = { ...config, prompt: defaultPrompts.en }
    const fresh = sessionPrompt(ticket('01', { status: 'needs-triage' }), feature, real, 'en')
    expect(fresh).toContain('Triage the ticket following docs/agents/triage-labels.md; do not implement it yet.')
    expect(fresh).not.toContain('Implement the ticket')
    expect(sessionPrompt(ticket('01', { status: 'needs-info' }), feature, real, 'de')).toContain(
      'Dem Ticket fehlen Angaben, setze es noch nicht um.'
    )
    expect(sessionPrompt(ticket('01', { status: 'ready-for-human' }), feature, real, 'en')).toContain(
      'Do not implement it on your own'
    )
    expect(sessionPrompt(ticket('01', { status: 'ready-for-agent' }), feature, real, 'en')).toContain(
      'Implement the ticket.'
    )
    expect(sessionPrompt(ticket('01', { status: 'claimed', type: 'research' }), feature, real, 'en')).toContain(
      'Research the question'
    )
    // Ein Bug wird erst nachgestellt und mit einem Test belegt, dann behoben.
    expect(sessionPrompt(ticket('01', { status: 'ready-for-agent', type: 'bug' }), feature, real, 'en')).toContain(
      'First reproduce it with the steps and write a test that fails because of it.'
    )
    expect(sessionPrompt(ticket('01', { status: 'needs-triage', type: 'bug' }), feature, real, 'en')).not.toContain(
      'Fix the bug'
    )
    expect(
      ['needs-triage', 'needs-info', 'ready-for-human', 'ready-for-agent', 'claimed', ''].map((status) =>
        sessionPhase({ status })
      )
    ).toEqual(['triage', 'clarify', 'human', 'build', 'build', 'build'])
  })

  it('gibt „Neue Session“ im Board den Rahmen des Features, ohne Ticket und ohne Auftrag', () => {
    const feature = { title: 'Alpha', path: entryPath('.scratch/alpha'), hasSpec: true }
    // Die eigene Vorlage mit deutschen und englischen Platzhaltern; Unbekanntes bleibt stehen.
    expect(boardSessionPrompt(feature, config, 'de')).toBe('B Alpha .scratch/alpha .scratch/alpha/spec.md {{y}}')
    const de = boardSessionPrompt(feature, { ...config, boardPrompt: defaultBoardPrompts.de }, 'de')
    expect(de).toContain('Feature „Alpha“ in .scratch/alpha/')
    expect(de).toContain('.scratch/alpha/spec.md')
    expect(de).toContain('Warte auf meine nächste Nachricht.')
    expect(de).toContain('schlag mir zuerst ein Ticket unter .scratch/alpha/issues/ vor')
    expect(
      boardSessionPrompt({ ...feature, hasSpec: false }, { ...config, boardPrompt: defaultBoardPrompts.en }, 'en')
    ).toContain('The spec is in the feature documentation')
  })

  it('füllt die Vorlage für ein neues Feature', () => {
    const feature = { title: 'Beta', path: entryPath('.scratch/beta'), description: 'Kurz.' }
    expect(featureSessionPrompt(feature, config, 'de')).toBe(
      'F Beta .scratch/beta .scratch/beta/spec.md Bisherige Beschreibung: Kurz.\n\n{{x}}'
    )
    expect(featureSessionPrompt({ ...feature, description: '' }, config, 'en')).toBe(
      'F Beta .scratch/beta .scratch/beta/spec.md {{x}}'
    )
    // Die Vorgaben nutzen nur Platzhalter, die es gibt.
    const english = featureSessionPrompt(feature, { ...config, featurePrompt: defaultFeaturePrompts.en }, 'en')
    const german = featureSessionPrompt(feature, { ...config, featurePrompt: defaultFeaturePrompts.de }, 'de')
    expect(english + german).not.toMatch(/\{\{/)
    expect(german).toContain('„Beta“ in .scratch/beta/')
    expect(
      featureSessionPrompt(
        { ...feature, ticket: '.scratch/beta/issues/01-erstes-konzept.md' },
        { ...config, featurePrompt: defaultFeaturePrompts.de },
        'de'
      )
    ).toContain('Dein Ticket ist .scratch/beta/issues/01-erstes-konzept.md.')
  })
})

describe('Farben nur für den Status', () => {
  it('gibt der Vorgabe nur Stufen-Töne', () => {
    expect(config.columns.map(({ color }) => color)).toEqual(['slate', 'violet', 'teal', 'orchid', 'moss', 'stone'])
    expect(columnColors).not.toContain('amber')
  })

  it('stellt Status-Farben gespeicherter Spalten auf freie Stufen-Töne um, einmal und dauerhaft', () => {
    // Die frühere Vorgabe: Grau, Violett, Blau, Gelb, Petrol, Grün.
    expect(migrateColumnColors(['slate', 'violet', 'blue', 'amber', 'teal', 'green'])).toEqual([
      'slate',
      'violet',
      'orchid',
      'moss',
      'teal',
      'stone'
    ])
    expect(migrateColumnColors(['blue', 'amber', 'green'])).toEqual(['teal', 'orchid', 'moss'])
    expect(migrateColumnColors(['rot', undefined])).toEqual(['slate', 'slate'])
    const stored = {
      columns: ['slate', 'violet', 'blue', 'amber', 'teal', 'green', 'blue', 'amber'].map((color, index) => ({
        id: `c${index}`,
        title: `C${index}`,
        color
      }))
    }
    const once = normalizeConfig(stored, config)
    expect(
      once.columns.map(({ color }) => color).every((color) => (columnColors as readonly string[]).includes(color))
    ).toBe(true)
    expect(normalizeConfig(once, config)).toEqual(once)
  })
})

describe('Vorlagen', () => {
  it('nennt fehlende Platzhalter in der Sprache der App, egal in welcher Sprache sie stehen', () => {
    expect(missingPlaceholders('prompt', defaultPrompts.de, 'de')).toEqual([])
    expect(missingPlaceholders('prompt', defaultPrompts.en, 'de')).toEqual([])
    expect(missingPlaceholders('prompt', 'Bearbeite {{file}}.', 'de')).toEqual(['{{auftrag}}'])
    expect(missingPlaceholders('prompt', 'Nichts', 'en')).toEqual(['{{file}}', '{{task}}'])
    expect(missingPlaceholders('featurePrompt', defaultFeaturePrompts.en, 'en')).toEqual([])
    expect(missingPlaceholders('boardPrompt', 'ohne', 'de')).toEqual(['{{ordner}}'])
  })

  it('bietet die Vorgaben zum Wiederherstellen an', () => {
    expect(defaultTemplates('en')).toEqual({
      prompt: defaultPrompts.en,
      featurePrompt: defaultFeaturePrompts.en,
      boardPrompt: defaultBoardPrompts.en
    })
    for (const [key, template] of Object.entries(defaultTemplates('de'))) {
      expect(missingPlaceholders(key as keyof ReturnType<typeof defaultTemplates>, template, 'de')).toEqual([])
    }
  })
})

describe('Triage-Regel', () => {
  it('lässt ungeklärte Tickets nur in der Spalte ihres Status und nennt den Grund (workflow-board/44)', () => {
    const fresh = ticket('05', { status: 'needs-triage' })
    // Die Spalte folgt dem Status, nicht `stage`: Verschieben ginge ins Leere.
    expect(moveRefusal(fresh, 'clarify', config)).toBe('triage')
    expect(moveRefusal(fresh, 'inbox', config)).toBeUndefined()
    expect(moveRefusal(ticket('05', { status: 'needs-info' }), 'clarify', config)).toBeUndefined()
    expect(moveRefusal(fresh, 'ready', config)).toBe('triage')
    expect(moveRefusal(ticket('05', { status: 'needs-info' }), 'build', config)).toBe('triage')
    expect(canMove(fresh, 'build', config)).toBe(false)
    expect(moveRefusal(ticket('05'), 'build', config)).toBeUndefined()
    expect(moveRefusal(ticket('05'), 'closed', config)).toBe('column')
    expect(moveRefusal(ticket('05', { status: 'resolved' }), 'build', config)).toBe('closed')
    expect(moveRefusal(ticket('05', { status: 'archived' }), 'inbox', config)).toBe('closed')
    // Die Grenze der Klärungs-Spalten bleibt bekannt, auch wenn die Klärung weiter rechts steht.
    const moved = moveColumn(config, 'clarify', 1)
    expect(triageLimit(moved)).toBe(2)
    expect(moveRefusal(fresh, 'ready', moved)).toBe('triage')
  })

  it('leitet die Phase aus Status und Spalte ab', () => {
    expect(isReviewColumn('verify', config)).toBe(true)
    expect(['inbox', 'clarify', 'ready', 'build', 'closed'].filter((id) => isReviewColumn(id, config))).toEqual([])
    expect(isReviewColumn('ready', { ...config, sessionTarget: '' })).toBe(false)
    expect(isReviewColumn('verify', { ...config, sessionTarget: '' })).toBe(true)
    expect(sessionPhase(ticket('05', { stage: 'verify' }), config)).toBe('review')
    expect(sessionPhase(ticket('05', { stage: 'build', status: 'claimed' }), config)).toBe('build')
    expect(sessionPhase(ticket('05', { stage: 'verify' }))).toBe('build')
    // Der Status geht vor: ein ungeklärtes Ticket in „Nachprüfen“ wird triagiert.
    expect(sessionPhase(ticket('05', { stage: 'verify', status: 'needs-triage' }), config)).toBe('triage')
    expect(sessionPhase(ticket('05', { status: 'ready-for-human' }), config)).toBe('human')
  })

  it('verschiebt beim Start nur beim Bauen und nur nach rechts', () => {
    expect(sessionMove(ticket('05'), config)).toBe('build')
    expect(sessionMove(ticket('05', { stage: 'build' }), config)).toBeUndefined()
    expect(sessionMove(ticket('05', { stage: 'verify' }), config)).toBeUndefined()
    expect(sessionMove(ticket('05', { status: 'needs-triage' }), config)).toBeUndefined()
    // Steht das Ticket rechts der Zielspalte, aber nicht in „Nachprüfen“, geht es auch nicht zurück.
    const wide = { ...config, sessionTarget: 'ready' }
    expect(sessionMove(ticket('05', { stage: 'build' }), wide)).toBeUndefined()
  })

  it('gibt „Nachprüfen“ den Prüf-Auftrag', () => {
    const feature = {
      id: 'f',
      path: entryPath('.scratch/f'),
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      sessions: [],
      specHash: '',
      autopilot: false,
      fastlane: false
    }
    const real = { ...config, prompt: defaultPrompts.de }
    const review = sessionPrompt(ticket('05', { stage: 'verify' }), feature, real, 'de')
    expect(review).toContain('Prüfe nach, was umgesetzt wurde, setze nichts Neues um.')
    expect(review).not.toContain('Setze das Ticket um.')
    expect(
      sessionPrompt(ticket('05', { stage: 'verify' }), feature, { ...config, prompt: defaultPrompts.en }, 'en')
    ).toContain('Review what was implemented')
  })
})

import { describe, expect, it } from 'vitest'
import {
  attentionCounts,
  canMove,
  columnFromStage,
  canStartSession,
  closeRefusal,
  columnOf,
  countTickets,
  isOpenWork,
  isReviewColumn,
  linkedSessions,
  liveSession,
  matchesFeature,
  moveRefusal,
  needsYouFirst,
  nextNumber,
  nextStart,
  openBlockers,
  blockerLabel,
  restorableTickets,
  reviewColumn,
  sessionLookup,
  sessionMove,
  statusColumn,
  ticketSessionState,
  triageLimit
} from '../../../../src/shared/workflow/board'
import {
  changeResolvedColumn,
  defaultConfig,
  defaultTemplates,
  migrateColumnColors,
  missingPlaceholders,
  moveColumn,
  newColumnId,
  normalizeConfig,
  removeColumn
} from '../../../../src/shared/workflow/config'
import type { Language } from '../../../../src/shared/i18n'
import { columnColors, type Feature, type Ticket, type WorkflowConfig } from '../../../../src/shared/workflow/model'
import { relativePath } from '../../../../src/shared/workflow/paths'
import {
  boardSessionPrompt as fillBoard,
  defaultBoardPrompts,
  defaultFeaturePrompts,
  defaultPrompts,
  featureSessionPrompt as fillFeature,
  sessionPhase,
  sessionPrompt as fillTicket,
  type PromptFeature
} from '../../../../src/shared/workflow/prompt'

// Die Füllfunktionen nehmen den Text der Vorlage; diese Fälle füllen wie früher die Texte der Konfiguration.
const sessionPrompt = (
  ticket: Ticket,
  feature: Feature | undefined,
  config: WorkflowConfig,
  language: Language
): string => fillTicket(config.prompt, ticket, feature, config, language)
const featureSessionPrompt = (feature: PromptFeature, config: WorkflowConfig, language: Language): string =>
  fillFeature(config.featurePrompt, feature, language)
const boardSessionPrompt = (
  feature: Pick<Feature, 'title' | 'path' | 'hasSpec'>,
  config: WorkflowConfig,
  language: Language
): string => fillBoard(config.boardPrompt, feature, language)

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(
  titles,
  'P {{datei}} {{spec}} {{referenzen}}{{auftrag}} {{unbekannt}}',
  'F {{name}} {{ordner}} {{spec}} {{beschreibung}}{{x}}',
  'B {{name}} {{folder}} {{spezifikation}} {{y}}'
)

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return {
    path: `.scratch/f/issues/${number}-t.md`,
    feature: 'f',
    number,
    title: `T${number}`,
    description: '',
    type: 'task',
    status: 'ready-for-agent',
    statusText: '',
    stage: '',
    blockedBy: [],
    criteria: [],
    references: [],
    sessions: [],
    archivedFrom: '',
    resolvedFrom: '',
    sunsetFrom: '',
    sections: [],
    comments: '',
    markdown: '',
    hash: '',
    ...fields
  }
}

describe('Spalte eines Tickets', () => {
  it('folgt resolved, dann stage, dann der Zuordnung, sonst dem Auffang', () => {
    expect(columnOf(ticket('01', { status: 'resolved', stage: 'build' }), config)).toBe('closed')
    expect(columnOf(ticket('01', { stage: 'build' }), config)).toBe('build')
    expect(columnOf(ticket('01', { stage: 'closed' }), config)).toBe('ready')
    expect(columnOf(ticket('01', { stage: 'gibt-es-nicht' }), config)).toBe('ready')
    expect(columnOf(ticket('01', { status: '' }), config)).toBe('inbox')
    expect(columnOf(ticket('01', { status: 'erfunden' }), { ...config, fallback: 'clarify' })).toBe('clarify')
  })
})

describe('Blockaden und Zähler', () => {
  const tickets = [
    ticket('01', { status: 'resolved' }),
    ticket('02', { blockedBy: ['01'] }),
    ticket('03', { blockedBy: ['01', '02'] }),
    ticket('04', { blockedBy: ['09'] }),
    ticket('01', { feature: 'anderes', path: 'x/anderes/issues/01-a.md' })
  ]
  it('zeigt offene und fehlende Abhängigkeiten im selben Feature', () => {
    expect(openBlockers(tickets[1]!, tickets)).toEqual([])
    expect(openBlockers(tickets[2]!, tickets).map(({ number }) => number)).toEqual(['02'])
    expect(openBlockers(tickets[3]!, tickets)).toEqual([
      { id: '09', feature: 'f', number: '09', elsewhere: false, ticket: undefined }
    ])
  })
  it('löst Abhängigkeiten in anderen Features auf', () => {
    const fremd = ticket('28', { feature: 'sessions', path: '.scratch/sessions/issues/28-s.md' })
    const fertig = ticket('03', { feature: 'sessions', path: '.scratch/sessions/issues/03-s.md', status: 'resolved' })
    const all = [fremd, fertig, ticket('28')]
    const waiting = ticket('12', { blockedBy: ['sessions/28', 'sessions/03', 'fehlt/01', 'f/28'] })
    const blockers = openBlockers(waiting, all)
    expect(blockers.map(({ id, ticket: found }) => [id, found?.path])).toEqual([
      ['sessions/28', '.scratch/sessions/issues/28-s.md'],
      ['fehlt/01', undefined],
      ['f/28', '.scratch/f/issues/28-t.md']
    ])
    expect(blockers.map(blockerLabel)).toEqual(['sessions #28', 'fehlt #01', '#28'])
    expect(canStartSession(waiting, all)).toBe(false)
    expect(countTickets([waiting], all).blocked).toBe(1)
    expect(openBlockers(ticket('12', { blockedBy: ['sessions/03'] }), all)).toEqual([])
    expect(
      closeRefusal(ticket('12', { criteria: [{ checked: true, label: 'a' }], blockedBy: ['sessions/28'] }), all)
    ).toBe('blocked')
  })
  it('zählt blockierte zu den offenen', () => {
    expect(countTickets(tickets.slice(0, 4))).toEqual({ open: 3, blocked: 2, closed: 1, archived: 0 })
  })
  it('schließt nur mit allen Kriterien und ohne Blockade', () => {
    const done = [{ checked: true, label: 'a' }]
    expect(closeRefusal(ticket('05'), tickets)).toBe('criteria')
    expect(closeRefusal(ticket('05', { criteria: [...done, { checked: false, label: 'b' }] }), tickets)).toBe(
      'criteria'
    )
    expect(closeRefusal(ticket('05', { criteria: done, blockedBy: ['02'] }), tickets)).toBe('blocked')
    expect(closeRefusal(ticket('05', { criteria: done }), tickets)).toBeUndefined()
    expect(closeRefusal(tickets[0]!, tickets)).toBe('closed')
  })
  it('bewegt und startet nur offene Tickets', () => {
    expect(canMove(ticket('05'), 'build', config)).toBe(true)
    expect(canMove(ticket('05'), 'closed', config)).toBe(false)
    expect(canMove(tickets[0]!, 'build', config)).toBe(false)
    expect(canStartSession(tickets[2]!, tickets)).toBe(false)
    expect(canStartSession(ticket('05', { status: 'wontfix' }), tickets)).toBe(false)
  })
  it('vergibt die nächste Nummer', () => {
    expect(nextNumber([])).toBe('01')
    expect(nextNumber(['01', '09', '03'])).toBe('10')
    expect(nextNumber(['099'])).toBe('100')
  })
})

describe('Feature-Suche', () => {
  const feature = {
    id: 'ai-workflow',
    path: '.scratch/workflow-board',
    title: 'Workflow-Board',
    description: 'Tickets neben dem Raster.',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    specHash: ''
  }

  it('findet Name, Ordner und Beschreibung ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(matchesFeature(feature, '')).toBe(true)
    expect(matchesFeature(feature, '  board ')).toBe(true)
    expect(matchesFeature(feature, 'AI-WORK')).toBe(true)
    expect(matchesFeature(feature, '.scratch/')).toBe(true)
    expect(matchesFeature(feature, 'raster')).toBe(true)
    expect(matchesFeature(feature, 'canvas')).toBe(false)
  })
})

describe('Einstellungen', () => {
  it('nimmt Gültiges und hält Zuordnungen auf vorhandenen Spalten', () => {
    const changed = normalizeConfig(
      {
        root: './docs/features/',
        columns: [
          { id: 'a', title: ' A ' },
          { id: 'a', title: 'doppelt' },
          { id: 'B!', title: 'ungültig' },
          { id: 'done', title: '', color: 'green' }
        ],
        mapping: { resolved: 'done', 'needs-info': 'fehlt' },
        fallback: 'done',
        sessionTarget: 'done',
        prompt: ''
      },
      config
    )
    expect(changed.root).toBe('docs/features')
    // Grün gehört dem Status einer Session: Die Spalte bekommt einen Stufen-Ton.
    expect(changed.columns).toEqual([
      { id: 'a', title: 'A', color: 'slate' },
      { id: 'done', title: 'done', color: 'moss' }
    ])
    expect(changed.fallback).toBe('a')
    expect(changed.mapping['needs-info']).toBe('a')
    expect(changed.mapping.resolved).toBe('done')
    expect(changed.sessionTarget).toBe('')
    expect(changed.prompt).toBe(config.prompt)
  })
  it('fällt bei Unsinn auf die Vorgabe zurück', () => {
    expect(normalizeConfig('kaputt', config)).toEqual(config)
    expect(normalizeConfig({ root: '../draußen' }, config).root).toBe('.scratch')
    // Gespeichert vor der Vorlage für Features: Sie kommt aus der Vorgabe.
    expect(normalizeConfig({ ...config, featurePrompt: undefined }, config).featurePrompt).toBe(config.featurePrompt)
    expect(normalizeConfig({ ...config, featurePrompt: 'Eigene' }, config).featurePrompt).toBe('Eigene')
    expect(normalizeConfig({ ...config, boardPrompt: undefined }, config).boardPrompt).toBe(config.boardPrompt)
    expect(normalizeConfig({ ...config, boardPrompt: '  ' }, config).boardPrompt).toBe(config.boardPrompt)
    expect(normalizeConfig({ ...config, boardPrompt: 'Eigene' }, config).boardPrompt).toBe('Eigene')
    // Sessions bei „Neues Ticket“ und „Neues Feature“: an, bis jemand sie abschaltet.
    expect(normalizeConfig({ ...config, ticketSession: undefined, featureSession: undefined }, config)).toMatchObject({
      ticketSession: true,
      featureSession: true
    })
    expect(normalizeConfig({ ...config, ticketSession: false }, config).ticketSession).toBe(false)
  })
  it('entfernt Spalten, ohne Zuordnungen ins Leere zeigen zu lassen', () => {
    const changed = removeColumn(config, 'inbox')
    expect(changed.columns.map(({ id }) => id)).not.toContain('inbox')
    expect(changed.fallback).toBe('clarify')
    expect(changed.mapping['needs-triage']).toBe('clarify')
    expect(removeColumn(config, 'closed')).toBe(config)
    expect(removeColumn(removeColumn(config, 'build'), 'build').sessionTarget).toBe('')
  })
  it('ordnet um und wechselt die geschlossene Spalte mit stabilen IDs', () => {
    expect(
      moveColumn(config, 'inbox', 1)
        .columns.map(({ id }) => id)
        .slice(0, 2)
    ).toEqual(['clarify', 'inbox'])
    expect(moveColumn(config, 'inbox', -1)).toBe(config)
    const changed = changeResolvedColumn(config, 'verify')
    expect(changed.mapping.resolved).toBe('verify')
    expect(changed.mapping['ready-for-human']).toBe('closed')
    expect(newColumnId(config, ['stage-1'])).toBe('stage-2')
  })
})

describe('Archiv', () => {
  it('zählt Archivierte für sich, sperrt sie und lässt nur archivierte erledigte Abhängigkeiten gelten', () => {
    const done = ticket('01', { status: 'archived', archivedFrom: 'resolved — fertig' })
    const dropped = ticket('02', { status: 'archived', archivedFrom: 'needs-triage' })
    const waiting = ticket('03', { blockedBy: ['01'] })
    const stuck = ticket('04', { blockedBy: ['02'] })
    const all = [done, dropped, waiting, stuck]
    expect(countTickets(all)).toEqual({ open: 2, blocked: 1, closed: 0, archived: 2 })
    expect(openBlockers(waiting, all)).toEqual([])
    expect(openBlockers(stuck, all).map(({ number }) => number)).toEqual(['02'])
    expect(canMove(dropped, 'build', config)).toBe(false)
    expect(canStartSession(dropped, all)).toBe(false)
    expect(closeRefusal(dropped, all)).toBe('closed')
    expect(all.filter(isOpenWork).map(({ number }) => number)).toEqual(['03', '04'])
  })
})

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
      path: '.scratch/f',
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      specHash: ''
    }
    expect(sessionPrompt(ticket('02'), feature, { ...config, prompt: '{{ticket}}|{{datei}}' }, 'de')).toBe(
      '.scratch/f/issues/02-t.md|.scratch/f/issues/02-t.md'
    )
  })

  it('füllt die Vorlage mit Ticket, Spezifikation, Referenzen und Auftrag', () => {
    const t = ticket('02', { type: 'research', references: ['docs/a.md'] })
    const feature = {
      id: 'f',
      path: '.scratch/f',
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      specHash: ''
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
      path: '.scratch/f',
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      specHash: ''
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
    const feature = { title: 'Alpha', path: '.scratch/alpha', hasSpec: true }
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
    const feature = { title: 'Beta', path: '.scratch/beta', description: 'Kurz.' }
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
      path: '.scratch/f',
      title: 'F',
      description: '',
      hasSpec: true,
      hasMap: false,
      hasIssues: true,
      sunset: false,
      sunsetReason: '',
      epic: '',
      specHash: ''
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

describe('Was dich braucht', () => {
  const sessions = [
    { id: 'a', status: 'needs-you' as const },
    { id: 'b', status: 'running' as const, replaces: ['b-alt'] },
    { id: 'c', status: 'free' as const },
    { id: 'd', status: 'ended' as const }
  ]
  const find = sessionLookup(sessions)

  it('nimmt den dringendsten Status der verknüpften Sessions, auch über frühere IDs', () => {
    expect(ticketSessionState(ticket('01', { sessions: ['d', 'c'] }), find)).toBe('free')
    expect(ticketSessionState(ticket('01', { sessions: ['b-alt', 'a'] }), find)).toBe('needs-you')
    expect(ticketSessionState(ticket('01', { sessions: ['b-alt'] }), find)).toBe('running')
    expect(ticketSessionState(ticket('01', { sessions: ['fehlt'] }), find)).toBe('none')
    expect(linkedSessions(ticket('01', { sessions: ['b', 'b-alt'] }), find).map(({ id }) => id)).toEqual(['b'])
  })

  it('zählt „braucht dich“ und „läuft“ getrennt und stellt wartende Karten nach vorn', () => {
    const list = [
      ticket('01', { sessions: ['b'] }),
      ticket('02', { sessions: ['a'] }),
      ticket('03'),
      ticket('04', { sessions: ['a'] })
    ]
    const state = (one: Ticket): ReturnType<typeof ticketSessionState> => ticketSessionState(one, find)
    expect(attentionCounts(list, state)).toEqual({ needsYou: 2, running: 1 })
    expect(needsYouFirst(list, state).map(({ number }) => number)).toEqual(['02', '04', '01', '03'])
  })

  it('bietet nach einer beendeten oder freien Session wieder den nächsten Start an', () => {
    const triaged = ticket('05', { sessions: ['c'] })
    expect(nextStart(triaged, [triaged], config, find)).toMatchObject({
      phase: 'build',
      canStart: true,
      preferOpen: false,
      session: { id: 'c' }
    })
    const waiting = ticket('06', { sessions: ['a'], status: 'needs-triage' })
    expect(nextStart(waiting, [waiting], config, find)).toMatchObject({
      phase: 'triage',
      canStart: true,
      preferOpen: true
    })
    expect(nextStart(ticket('07', { status: 'resolved' }), [], config, find)).toMatchObject({
      canStart: false,
      reason: 'closed'
    })
    expect(nextStart(ticket('08'), [], config, find, true)).toMatchObject({ canStart: false, reason: 'sunset' })
  })

  it('findet die Tickets, die Wiederbeleben zurücksetzen kann', () => {
    const list = [
      ticket('01', { status: 'wontfix', sunsetFrom: 'claimed' }),
      ticket('02', { status: 'wontfix' }),
      ticket('03', { sunsetFrom: 'x' })
    ]
    expect(restorableTickets(list, 'f').map(({ number }) => number)).toEqual(['01'])
  })
})

describe('Laufende Session vor einem neuen Start (session-templates/11)', () => {
  const sessions = [
    { id: 'frei', status: 'free' as const, location: 'app' as const },
    { id: 'wartet', status: 'needs-you' as const, location: 'terminal' as const },
    { id: 'neu', status: undefined, location: 'background' as const },
    { id: 'vorbei', status: 'ended' as const, location: 'nowhere' as const },
    { id: 'ohne-ort', status: 'free' as const, location: undefined },
    { id: 'archiviert', status: 'free' as const, location: 'app' as const, archived: true }
  ]
  const find = sessionLookup(sessions)
  const live = (...ids: string[]): string | undefined => liveSession(ticket('01', { sessions: ids }), find)?.id

  it('zählt jede verknüpfte Session mit lebendem Prozess, auch frei oder ohne Status, die dringendste zuerst', () => {
    expect(live('frei')).toBe('frei')
    expect(live('neu')).toBe('neu')
    expect(live('frei', 'wartet')).toBe('wartet')
    // Die oberste beendete verdeckt keine laufende dahinter.
    expect(live('vorbei', 'neu')).toBe('neu')
  })

  it('fragt nicht bei beendeten, archivierten, unbekannten oder ortlosen Sessions', () => {
    expect(live()).toBeUndefined()
    expect(live('vorbei', 'archiviert', 'ohne-ort', 'fehlt')).toBeUndefined()
  })
})

describe('Status vor stage (workflow-board/44)', () => {
  it('stellt needs-triage und needs-info in die Spalte ihres Status, auch wenn stage eine andere nennt', () => {
    expect(columnOf(ticket('01', { status: 'needs-info', stage: 'build' }), config)).toBe('clarify')
    expect(columnOf(ticket('01', { status: 'needs-triage', stage: 'verify' }), config)).toBe('inbox')
    expect(columnFromStage(ticket('01', { status: 'needs-info', stage: 'build' }), config)).toBe(false)
    // Fehlt die Spalte der Zuordnung, gilt die Auffangspalte.
    expect(statusColumn('needs-info', { ...config, mapping: { ...config.mapping, 'needs-info': 'weg' } })).toBe('inbox')
  })

  it('lässt andere Status weiter stage folgen', () => {
    for (const status of ['ready-for-agent', 'ready-for-human', 'claimed', 'wontfix', '']) {
      expect(columnOf(ticket('01', { status, stage: 'build' }), config)).toBe('build')
      expect(columnFromStage(ticket('01', { status, stage: 'build' }), config)).toBe(true)
    }
    expect(columnOf(ticket('01', { status: 'resolved', stage: 'build' }), config)).toBe('closed')
  })

  it('startet triagieren oder klären, auch aus einer Spalte weiter rechts', () => {
    const real = { ...config, prompt: defaultPrompts.de }
    expect(sessionPhase(ticket('01', { status: 'needs-triage', stage: 'build' }), real)).toBe('triage')
    expect(sessionPhase(ticket('01', { status: 'needs-info', stage: 'verify' }), real)).toBe('clarify')
    expect(nextStart(ticket('01', { status: 'needs-info', stage: 'verify' }), [], real, () => undefined).phase).toBe(
      'clarify'
    )
  })
})

describe('Nachprüfen schließt (workflow-board/40)', () => {
  const feature = {
    id: 'f',
    path: '.scratch/f',
    title: 'F',
    description: '',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    specHash: ''
  }
  const real = { ...config, prompt: defaultPrompts.de }

  it('findet die Spalte „Nachprüfen“, ohne sie keine', () => {
    expect(reviewColumn(config)?.id).toBe('verify')
    const without = { ...config, columns: config.columns.filter(({ id }) => id !== 'verify'), sessionTarget: 'build' }
    // Rechts von „Bauen“ liegt dann nur noch die geschlossene Spalte.
    expect(reviewColumn(without)).toBeUndefined()
  })

  it('lässt die Bau-Session in „Nachprüfen“ enden, nicht schließen', () => {
    const de = sessionPrompt(ticket('01', { status: 'ready-for-agent' }), feature, real, 'de')
    expect(de).toContain('Setze das Ticket um.')
    expect(de).toContain('stelle das Ticket in die Spalte „Nachprüfen“: Setze im Frontmatter stage: verify.')
    expect(de).toContain('Setze den Status nicht auf resolved')
    const en = sessionPrompt(
      ticket('01', { status: 'claimed', type: 'bug' }),
      feature,
      { ...real, prompt: defaultPrompts.en },
      'en'
    )
    expect(en).toContain('First reproduce it')
    expect(en).toContain(
      'move the ticket to the column "Nachprüfen": set stage: verify in the frontmatter. Do not set the status to resolved'
    )
    // Wayfinding-Tickets schließen sich weiter selbst.
    expect(sessionPrompt(ticket('01', { type: 'research' }), feature, real, 'de')).not.toContain('stage:')
  })

  it('bleibt beim bisherigen Auftrag, wenn es keine Spalte „Nachprüfen“ gibt', () => {
    const without = { ...real, columns: real.columns.filter(({ id }) => id !== 'verify') }
    const text = sessionPrompt(ticket('01'), feature, without, 'de')
    expect(text).toContain('Setze das Ticket um. Prüfe die Abnahmekriterien und halte die Ergebnisse im Ticket fest.')
    expect(text).not.toContain('stage:')
  })

  it('schließt in der Nachprüfung nur, wenn alles stimmt, sonst zurück nach „Bauen“', () => {
    const de = sessionPrompt(ticket('01', { stage: 'verify' }), feature, real, 'de')
    expect(de).toContain('Prüfe den Commit zum Ticket und jedes Abnahmekriterium selbst')
    expect(de).toContain('Stimmt alles, schließ das Ticket mit Status resolved')
    expect(de).toContain('Zurück heißt: Setze im Frontmatter stage: build („Bauen“).')
    expect(
      sessionPrompt(ticket('01', { stage: 'verify' }), feature, { ...real, prompt: defaultPrompts.en }, 'en')
    ).toContain('Back means: set stage: build ("Bauen") in the frontmatter.')
    // Die Karte bietet in „Nachprüfen“ „Nachprüfen“ als Start an.
    expect(nextStart(ticket('01', { stage: 'verify' }), [], real, () => undefined).phase).toBe('review')
  })
})

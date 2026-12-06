import { describe, expect, it } from 'vitest'
import { canMove, canStartSession, closeRefusal, columnOf, countTickets, isOpenWork, matchesFeature, nextNumber, openBlockers } from './board'
import { changeResolvedColumn, defaultConfig, moveColumn, newColumnId, normalizeConfig, removeColumn } from './config'
import type { Ticket } from './model'
import { relativePath } from './paths'
import { boardSessionPrompt, defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts, featureSessionPrompt, sessionPhase, sessionPrompt } from './prompt'

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
const config = defaultConfig(titles, 'P {{datei}} {{spec}} {{referenzen}}{{auftrag}} {{unbekannt}}', 'F {{name}} {{ordner}} {{spec}} {{beschreibung}}{{x}}', 'B {{name}} {{folder}} {{spezifikation}} {{y}}')

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return {
    path: `.scratch/f/issues/${number}-t.md`, feature: 'f', number, title: `T${number}`, description: '', type: 'task',
    status: 'ready-for-agent', statusText: '', stage: '', blockedBy: [], criteria: [], references: [], sessions: [], archivedFrom: '',
    markdown: '', hash: '', ...fields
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
    expect(openBlockers(tickets[3]!, tickets)).toEqual([{ number: '09', ticket: undefined }])
  })
  it('zählt blockierte zu den offenen', () => {
    expect(countTickets(tickets.slice(0, 4))).toEqual({ open: 3, blocked: 2, closed: 1, archived: 0 })
  })
  it('schließt nur mit allen Kriterien und ohne Blockade', () => {
    const done = [{ checked: true, label: 'a' }]
    expect(closeRefusal(ticket('05'), tickets)).toBe('criteria')
    expect(closeRefusal(ticket('05', { criteria: [...done, { checked: false, label: 'b' }] }), tickets)).toBe('criteria')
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
  const feature = { id: 'ai-workflow', path: '.scratch/ai-workflow', title: 'Workflow-Board', description: 'Tickets neben dem Raster.', hasSpec: true, hasMap: false, hasIssues: true, sunset: false, sunsetReason: '', specHash: '' }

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
    const changed = normalizeConfig({
      root: './docs/features/',
      columns: [{ id: 'a', title: ' A ' }, { id: 'a', title: 'doppelt' }, { id: 'B!', title: 'ungültig' }, { id: 'done', title: '', color: 'green' }],
      mapping: { resolved: 'done', 'needs-info': 'fehlt' },
      fallback: 'done',
      sessionTarget: 'done',
      prompt: ''
    }, config)
    expect(changed.root).toBe('docs/features')
    expect(changed.columns).toEqual([{ id: 'a', title: 'A', color: 'slate' }, { id: 'done', title: 'done', color: 'green' }])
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
    expect(normalizeConfig({ ...config, ticketSession: undefined, featureSession: undefined }, config)).toMatchObject({ ticketSession: true, featureSession: true })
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
    expect(moveColumn(config, 'inbox', 1).columns.map(({ id }) => id).slice(0, 2)).toEqual(['clarify', 'inbox'])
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
    ['.scratch', '.scratch'], ['./docs\\features/', 'docs/features'], ['../x', undefined], ['/etc', undefined],
    ['C:/x', undefined], ['a//b', undefined], ['con', undefined], ['a/b.', undefined], ['', undefined]
  ])('%s', (input, expected) => expect(relativePath(input)).toBe(expected))

  it('füllt die Vorlage mit Ticket, Spezifikation, Referenzen und Auftrag', () => {
    const t = ticket('02', { type: 'research', references: ['docs/a.md'] })
    const feature = { id: 'f', path: '.scratch/f', title: 'F', description: '', hasSpec: true, hasMap: false, hasIssues: true, sunset: false, sunsetReason: '', specHash: '' }
    expect(sessionPrompt(t, feature, config, 'de')).toBe(
      'P .scratch/f/issues/02-t.md .scratch/f/spec.md Dateireferenzen:\n- docs/a.md\n\nRecherchiere die Frage anhand von Primärquellen. Halte Befunde und offene Punkte im Ticket fest. {{unbekannt}}'
    )
    expect(sessionPrompt(ticket('02'), { ...feature, hasSpec: false }, config, 'en')).toContain('the feature documentation')
  })

  it('verlangt in der Triage keine Umsetzung: Erst der Status, dann der Typ', () => {
    const feature = { id: 'f', path: '.scratch/f', title: 'F', description: '', hasSpec: true, hasMap: false, hasIssues: true, sunset: false, sunsetReason: '', specHash: '' }
    const real = { ...config, prompt: defaultPrompts.en }
    const fresh = sessionPrompt(ticket('01', { status: 'needs-triage' }), feature, real, 'en')
    expect(fresh).toContain('Triage the ticket following docs/agents/triage-labels.md; do not implement it yet.')
    expect(fresh).not.toContain('Implement the ticket')
    expect(sessionPrompt(ticket('01', { status: 'needs-info' }), feature, real, 'de')).toContain('Dem Ticket fehlen Angaben, setze es noch nicht um.')
    expect(sessionPrompt(ticket('01', { status: 'ready-for-human' }), feature, real, 'en')).toContain('Do not implement it on your own')
    expect(sessionPrompt(ticket('01', { status: 'ready-for-agent' }), feature, real, 'en')).toContain('Implement the ticket.')
    expect(sessionPrompt(ticket('01', { status: 'claimed', type: 'research' }), feature, real, 'en')).toContain('Research the question')
    // Ein Bug wird erst nachgestellt und mit einem Test belegt, dann behoben.
    expect(sessionPrompt(ticket('01', { status: 'ready-for-agent', type: 'bug' }), feature, real, 'en'))
      .toContain('First reproduce it with the steps and write a test that fails because of it.')
    expect(sessionPrompt(ticket('01', { status: 'needs-triage', type: 'bug' }), feature, real, 'en')).not.toContain('Fix the bug')
    expect(['needs-triage', 'needs-info', 'ready-for-human', 'ready-for-agent', 'claimed', ''].map((status) => sessionPhase({ status })))
      .toEqual(['triage', 'info', 'human', 'work', 'work', 'work'])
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
    expect(boardSessionPrompt({ ...feature, hasSpec: false }, { ...config, boardPrompt: defaultBoardPrompts.en }, 'en')).toContain('The spec is in the feature documentation')
  })

  it('füllt die Vorlage für ein neues Feature', () => {
    const feature = { title: 'Beta', path: '.scratch/beta', description: 'Kurz.' }
    expect(featureSessionPrompt(feature, config, 'de')).toBe('F Beta .scratch/beta .scratch/beta/spec.md Bisherige Beschreibung: Kurz.\n\n{{x}}')
    expect(featureSessionPrompt({ ...feature, description: '' }, config, 'en')).toBe('F Beta .scratch/beta .scratch/beta/spec.md {{x}}')
    // Die Vorgaben nutzen nur Platzhalter, die es gibt.
    const english = featureSessionPrompt(feature, { ...config, featurePrompt: defaultFeaturePrompts.en }, 'en')
    const german = featureSessionPrompt(feature, { ...config, featurePrompt: defaultFeaturePrompts.de }, 'de')
    expect(english + german).not.toMatch(/\{\{/)
    expect(german).toContain('„Beta“ in .scratch/beta/')
    expect(featureSessionPrompt({ ...feature, ticket: '.scratch/beta/issues/01-erstes-konzept.md' }, { ...config, featurePrompt: defaultFeaturePrompts.de }, 'de'))
      .toContain('Dein Ticket ist .scratch/beta/issues/01-erstes-konzept.md.')
  })
})

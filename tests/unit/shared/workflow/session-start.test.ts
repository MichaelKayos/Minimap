// Start einer Session mit einer Vorlage (session-templates/05): Einstieg einer
// Karte, Standard-Vorlage je Einstieg, Füllen aus dem Text der Vorlage und
// Zielspalte beim Start.
import { entryPath } from '@src/shared/brands'
import { describe, expect, it } from 'vitest'
import { sessionMove } from '@src/shared/workflow/board'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { fillPrompt, freeSessionPrompt, type PromptSubject } from '@src/shared/workflow/prompt'
import {
  defaultFor,
  templatesFor,
  templateTarget,
  ticketEntry,
  type SessionTemplate
} from '@src/shared/workflow/templates'
import { ticket as buildTicket } from '@tests/unit/builders'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'ALT {{file}}', 'ALT-F {{name}}', 'ALT-B {{name}}')
const builtin = builtinTemplates('de', config, false)

function ticket(fields: Partial<Ticket> = {}): Ticket {
  return buildTicket({
    path: entryPath('.scratch/f/issues/04-t.md'),
    feature: 'f',
    number: '04',
    title: 'T',
    ...fields
  })
}

function file(id: string, fields: Partial<SessionTemplate>): SessionTemplate {
  return { id, origin: 'repo', name: id, description: '', entries: ['ticket'], defaults: [], prompt: '', ...fields }
}

describe('Einstieg einer Karte', () => {
  it('ist für Bugs „bug-ticket“, für jeden anderen Typ „ticket“', () => {
    expect(ticketEntry({ type: 'bug' })).toBe('bug-ticket')
    for (const type of ['task', 'research', 'prototype', 'grilling', 'review', 'unbekannt'])
      expect(ticketEntry({ type })).toBe('ticket')
  })

  it('bietet einem Bug nur Bug-Vorlagen an und anderen Karten nie eine reine Bug-Vorlage', () => {
    const bugOnly = (template: SessionTemplate): boolean =>
      template.entries.includes('bug-ticket') && !template.entries.includes('ticket')
    expect(
      templatesFor([], ticketEntry({ type: 'bug' }), builtin).every(({ entries }) => entries.includes('bug-ticket'))
    ).toBe(true)
    expect(templatesFor([], ticketEntry({ type: 'task' }), builtin).some(bugOnly)).toBe(false)
    const files = [file('diagnose', { entries: ['bug-ticket'] }), file('bauen', { entries: ['ticket'] })]
    expect(templatesFor(files, 'bug-ticket').map(({ id }) => id)).toEqual(['diagnose'])
    expect(templatesFor(files, 'ticket').map(({ id }) => id)).toEqual(['bauen'])
  })
})

describe('Standard-Vorlage beim Klick', () => {
  it('nimmt je Einstieg die eingebaute Vorgabe, solange es keine Dateien gibt', () => {
    expect(defaultFor([], 'ticket', builtin)?.id).toBe('ticket-bearbeiten')
    expect(defaultFor([], 'bug-ticket', builtin)?.id).toBe('bug-diagnose')
    expect(defaultFor([], 'new-ticket', builtin)?.id).toBe('ticket-bearbeiten')
    expect(defaultFor([], 'new-bug', builtin)?.id).toBe('bug-diagnose')
    expect(defaultFor([], 'new-feature', builtin)?.id).toBe('feature-klaeren')
    expect(defaultFor([], 'feature-session', builtin)?.id).toBe('neue-session')
  })

  it('nimmt die markierte Datei-Vorlage, die Knopf und Start benennt', () => {
    const files = [
      file('a', { entries: ['ticket'] }),
      file('b', { name: 'Umsetzen', entries: ['ticket'], defaults: ['ticket'] })
    ]
    expect(defaultFor(files, 'ticket', builtin)?.name).toBe('Umsetzen')
  })
})

describe('Prompt aus dem Text der Vorlage', () => {
  const feature = { title: 'Alpha', path: entryPath('.scratch/alpha'), hasSpec: true }

  it('füllt den Text der Vorlage, nicht die Prompts der Konfiguration', () => {
    const subject: PromptSubject = { kind: 'ticket', ticket: ticket(), feature }
    expect(fillPrompt('/tdd {{file}} {{spec}} {{ticket}} {{x}}', subject, config, 'de')).toBe(
      '/tdd .scratch/f/issues/04-t.md .scratch/alpha/spec.md .scratch/f/issues/04-t.md {{x}}'
    )
    expect(fillPrompt('{{task}}', subject, config, 'en')).toContain('Implement the ticket.')
  })

  it('füllt ein Ticket, das es noch nicht gibt, nach seiner Phase (Vorschau in „Neues Ticket“)', () => {
    const fresh: PromptSubject = {
      kind: 'ticket',
      ticket: {
        path: entryPath('.scratch/alpha/issues/05-neu.md'),
        type: 'bug',
        status: 'needs-triage',
        stage: '',
        references: []
      },
      feature
    }
    const text = fillPrompt('{{datei}}: {{auftrag}}', fresh, config, 'de')
    expect(text.startsWith('.scratch/alpha/issues/05-neu.md: Triagiere das Ticket')).toBe(true)
  })

  it('füllt Features und das Board mit ihren Platzhaltern', () => {
    const created: PromptSubject = {
      kind: 'feature',
      feature: {
        title: 'Beta',
        path: entryPath('.scratch/beta'),
        description: 'Kurz.',
        ticket: '.scratch/beta/issues/01-erstes-konzept.md'
      }
    }
    expect(fillPrompt('{{name}}|{{folder}}|{{ticket}}|{{description}}', created, config, 'de')).toBe(
      'Beta|.scratch/beta|.scratch/beta/issues/01-erstes-konzept.md|Bisherige Beschreibung: Kurz.\n\n'
    )
    expect(fillPrompt('{{name}} {{ordner}} {{spec}}', { kind: 'board', feature }, config, 'de')).toBe(
      'Alpha .scratch/alpha .scratch/alpha/spec.md'
    )
  })
})

describe('Prompt einer Session im Epic (workflow-board/57)', () => {
  const epic = (fields: Partial<Extract<PromptSubject, { kind: 'epic' }>['epic']> = {}): PromptSubject => ({
    kind: 'epic',
    epic: { id: 'farm', title: 'Farm', description: '', features: [], ...fields }
  })

  it('füllt Name, ID, Beschreibung und je Feature eine Zeile mit Spezifikation oder Ordner', () => {
    const subject = epic({
      description: ' Alles rund um den Hof. ',
      features: [
        { title: 'Ställe', path: entryPath('.scratch/staelle'), hasSpec: true },
        { title: 'Felder', path: entryPath('.scratch/felder'), hasSpec: false }
      ]
    })
    expect(fillPrompt('{{name}}|{{epic}}|{{beschreibung}}{{features}}', subject, config, 'de')).toBe(
      'Farm|farm|Beschreibung: Alles rund um den Hof.\n\n- Ställe: .scratch/staelle/spec.md\n- Felder: .scratch/felder/'
    )
  })

  it('ohne Beschreibung bleibt der Platzhalter leer, ohne Features steht es da', () => {
    expect(fillPrompt('{{description}}{{features}}', epic(), config, 'en')).toBe('- (no features yet)')
    expect(fillPrompt('{{beschreibung}}{{features}}', epic(), config, 'de')).toBe('- (noch keine Features)')
  })

  it('die eingebaute Vorlage nennt Epic und Features', () => {
    const template = builtin.find(({ entries }) => entries.includes('epic-session'))!
    const text = fillPrompt(
      template.prompt,
      epic({ features: [{ title: 'Ställe', path: entryPath('.scratch/staelle'), hasSpec: true }] }),
      config,
      'de'
    )
    expect(text).toContain('Wir arbeiten am Epic „Farm“.')
    expect(text).toContain('- Ställe: .scratch/staelle/spec.md')
    expect(text).toContain('epic: "farm"')
    expect(text).not.toMatch(/\{\{/)
  })
})

describe('Prompt einer Session ohne Feature (session-templates/07 und 08)', () => {
  const session = (file?: string): PromptSubject => ({ kind: 'session', ...(file === undefined ? {} : { file }) })

  it('ohne Datei: {{datei}}/{{file}} werden leer, ohne Leerraum am Zeilenende', () => {
    expect(fillPrompt('/grilling {{datei}}\n\nFrag mich.', session(), config, 'de')).toBe('/grilling\n\nFrag mich.')
    expect(fillPrompt('{{file}}\n\nWait.', session(), config, 'en')).toBe('Wait.')
    expect(fillPrompt('Bereite den Ordner vor.', session(), config, 'de')).toBe('Bereite den Ordner vor.')
  })

  it('mit Platzhalter: die Erwähnung steht an seiner Stelle, nicht zusätzlich am Anfang', () => {
    expect(fillPrompt('/research {{file}}\n\nUse sources.', session('@docs/a.md'), config, 'en')).toBe(
      '/research @docs/a.md\n\nUse sources.'
    )
    expect(fillPrompt('Lies {{datei}} und {{file}}.', session('@"a b.md"'), config, 'de')).toBe(
      'Lies @"a b.md" und @"a b.md".'
    )
  })

  it('ohne Platzhalter: die Erwähnung steht am Anfang, durch eine Leerzeile getrennt', () => {
    expect(fillPrompt('Ich habe eine Idee.', session('@notes/idee.md'), config, 'de')).toBe(
      '@notes/idee.md\n\nIch habe eine Idee.'
    )
  })

  it('„Keine Vorlage“ (leerer Text): nur die Erwähnung, mit Leerzeichen zum Weiterschreiben', () => {
    expect(fillPrompt('', session('@src/main.ts'), config, 'de')).toBe('@src/main.ts ')
    expect(fillPrompt('', session(), config, 'de')).toBe('')
  })

  it('mehrere markierte Dateien (session-templates/10): alle Erwähnungen an der Stelle des Platzhalters oder am Anfang', () => {
    const files = '@a.md @"docs/b c.md" @src/main.ts'
    expect(fillPrompt('/grilling {{datei}}\n\nFrag mich.', session(files), config, 'de')).toBe(
      '/grilling @a.md @"docs/b c.md" @src/main.ts\n\nFrag mich.'
    )
    expect(fillPrompt('Ich habe eine Idee.', session(files), config, 'de')).toBe(`${files}\n\nIch habe eine Idee.`)
    expect(fillPrompt('', session(files), config, 'de')).toBe(`${files} `)
  })

  it('lässt Platzhalter anderer Einstiege stehen und braucht keine Konfiguration', () => {
    expect(freeSessionPrompt('{{ticket}} {{spec}}', '@a.md')).toBe('@a.md\n\n{{ticket}} {{spec}}')
  })
})

describe('Zielspalte beim Start', () => {
  const move = (target: string | undefined, fields: Partial<Ticket> = {}): string | undefined =>
    sessionMove(ticket(fields), config, templateTarget({ target }, config))

  it('folgt der Zielspalte der Vorlage statt sessionTarget', () => {
    expect(config.sessionTarget).toBe('build')
    expect(move('verify')).toBe('verify')
    expect(move(undefined)).toBe('build')
    // Eine unbekannte Spalte zählt wie keine.
    expect(move('gibt-es-nicht')).toBe('build')
  })

  it('lässt das Ticket mit leerer Zielspalte stehen', () => {
    expect(move('')).toBeUndefined()
  })

  it('bewegt ein Ticket in der Triage nicht und nie nach links', () => {
    expect(move('verify', { status: 'needs-triage' })).toBeUndefined()
    expect(move('clarify', { stage: 'build', status: 'claimed' })).toBeUndefined()
    expect(move('build', { stage: 'verify', status: 'claimed' })).toBeUndefined()
  })

  it('bewegt mit der eingebauten „Umsetzen“ nach „Nachprüfen“', () => {
    const umsetzen = builtin.find(({ id }) => id === 'umsetzen')!
    expect(sessionMove(ticket(), config, templateTarget(umsetzen, config))).toBe('verify')
  })
})

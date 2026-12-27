/**
 * Reine Logik des Reiters „Variablen“ (cli-aufrufe/38, Clickdummy 37): Katalog aus dem Verzeichnis, Beispielwert am
 * ersten Ort der `uses`, Reiter, Kontext der Beispielwerte und die Variablen unter dem Prompt einer Vorlage.
 */
import { describe, expect, it } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { config } from '@tests/unit/shared/workflow/board.testutil'
import { templateVariables } from '@src/shared/template-variables/registry'
import type { TemplateContext, TemplateVariable } from '@src/shared/template-variables/types'
import {
  catalogGroups,
  exampleContext,
  exampleOf,
  promptVariables,
  usesInRegistry
} from '@src/renderer/src/workflow/template-variables-view'
import { anchorOf, TEMPLATES_TABS } from '@src/renderer/src/workflow/templates-tabs'

const byId = (id: string): TemplateVariable => templateVariables.find((variable) => variable.id === id)!
const describe_ = (variable: TemplateVariable): string => variable.description
const all = { query: '', use: '' } as const

const withEpic = {
  ...config,
  epics: [{ id: 'konto', title: 'Konto und Zugang', description: 'Anmelden.', features: [] }]
}
const selected = ticket({
  path: '.scratch/anmeldung/issues/03-passwort.md',
  feature: 'anmeldung',
  title: 'Passwort vergessen',
  references: ['docs/a.md']
})
const anmeldung = feature({ id: 'anmeldung', path: '.scratch/anmeldung', title: 'Anmeldung', epic: 'konto' })

/** Der Kontext mit gewähltem Ticket, Feature und Epic, Git und Umgebung. */
const full = (): TemplateContext =>
  exampleContext({
    main: {
      environment: { name: 'nordlicht', path: '/beispiel/nordlicht' },
      date: '2026-12-22',
      git: { branch: 'feature/passwort', base: 'main' }
    },
    config: withEpic,
    tickets: [selected],
    features: [anmeldung],
    ticketPath: selected.path,
    language: 'de',
    provider: 'claude'
  })

describe('Beispielwert am ersten Ort der `uses` (Q40)', () => {
  it('`name` zeigt im Ticket den Titel des Features, nicht den des Epics', () => {
    expect(exampleOf(byId('name'), full())).toEqual({ kind: 'value', lines: ['Anmeldung'], more: 0 })
  })

  it('`epic-titel` kommt über das Feature des Tickets', () => {
    expect(exampleOf(byId('epic-title'), full())).toEqual({ kind: 'value', lines: ['Konto und Zugang'], more: 0 })
  })

  it('ohne Wert am ersten Ort gilt der nächste Ort: `beschreibung` aus dem Epic', () => {
    expect(exampleOf(byId('description'), full())).toEqual({
      kind: 'value',
      lines: ['Beschreibung: Anmelden.'],
      more: 0
    })
  })

  it('ohne Kontext „leer“; `spezifikation` zeigt, was der Resolver gibt', () => {
    const none = exampleContext({ language: 'de', tickets: [], features: [] })
    expect(exampleOf(byId('ticket-title'), none)).toEqual({ kind: 'empty' })
    expect(exampleOf(byId('branch'), none)).toEqual({ kind: 'empty' })
    expect(exampleOf(byId('spec'), none).kind).toBe('value')
  })

  it('mehr als drei Zeilen: die ersten drei und die Zahl der übrigen', () => {
    const many = exampleContext({
      language: 'de',
      config: withEpic,
      tickets: [{ ...selected, references: ['a', 'b', 'c', 'd', 'e'] }],
      features: [anmeldung],
      ticketPath: selected.path
    })
    const value = exampleOf(byId('references'), many)
    expect(value).toMatchObject({ kind: 'value', more: 3 })
    expect(value.kind === 'value' && value.lines).toHaveLength(3)
  })
})

describe('Kontext der Beispielwerte (aktuelle Umgebung, nur lesend)', () => {
  it('trägt Ticket, Feature, Epic, Git, Umgebung, Datum, Sprache, Anbieter und Einrichtung', () => {
    const context = full()
    expect(context.ticket?.title).toBe('Passwort vergessen')
    expect(context.feature).toMatchObject({ title: 'Anmeldung', epic: 'konto', hasSpec: true })
    expect(context.epic).toMatchObject({ id: 'konto', title: 'Konto und Zugang' })
    expect(context.epic?.features.map(({ title }) => title)).toEqual(['Anmeldung'])
    expect(context.git).toEqual({ branch: 'feature/passwort', base: 'main' })
    expect(context.setup).toEqual({ project: 'nordlicht', tickets: config.root })
    expect(context).toMatchObject({ date: '2026-12-22', language: 'de', provider: 'claude' })
    expect(context.model).toBeUndefined()
  })

  it('ohne gewähltes Ticket fehlen Ticket, Feature und Epic', () => {
    const context = exampleContext({ language: 'en', config, tickets: [selected], features: [anmeldung] })
    expect(context.ticket).toBeUndefined()
    expect(context.feature).toBeUndefined()
    expect(context.epic).toBeUndefined()
  })
})

describe('Katalog in Gruppen je Kontext', () => {
  it('folgt dem Verzeichnis: jede Variable einmal, Anker `variable-<id>`', () => {
    const rows = catalogGroups(full(), 'de', all, describe_).flatMap((group) => group.rows)
    expect(rows.map((row) => row.id)).toEqual(templateVariables.map((variable) => variable.id))
    expect(rows.find((row) => row.id === 'branch')?.anchor).toBe('variable-branch')
    expect(anchorOf('date')).toBe('variable-date')
  })

  it('eine neue Variable im Verzeichnis erscheint ohne Änderung, in ihrer Gruppe', () => {
    const probe: TemplateVariable = {
      id: 'probe',
      names: { de: 'probe-de', en: 'probe-en' },
      description: 'branch',
      context: 'app',
      uses: [{ use: 'cli' }],
      resolve: () => 'Wert'
    }
    const groups = catalogGroups(full(), 'en', all, describe_, [...templateVariables, probe])
    const row = groups.find((group) => group.context === 'app')?.rows.find((one) => one.id === 'probe')
    expect(row).toMatchObject({ names: ['probe-en', 'probe-de'], anchor: 'variable-probe' })
    expect(row?.value).toEqual({ kind: 'value', lines: ['Wert'], more: 0 })
    expect(usesInRegistry([probe])).toEqual(['cli'])
  })

  it('Namen: die Sprache der App zuerst, gleiche Namen einmal', () => {
    const rows = catalogGroups(full(), 'en', all, describe_).flatMap((group) => group.rows)
    expect(rows.find((row) => row.id === 'date')?.names).toEqual(['date', 'datum'])
    expect(rows.find((row) => row.id === 'branch')?.names).toEqual(['branch'])
  })

  it('Filter nach Text (auch `{{name}}`) und nach Ort; ohne Treffer keine Gruppe', () => {
    const branch = catalogGroups(full(), 'de', { query: '{{branch}}', use: '' }, describe_)
    expect(branch.flatMap((group) => group.rows.map((row) => row.id))).toEqual(['branch'])
    const cli = catalogGroups(full(), 'de', { query: '', use: 'cli' }, describe_).flatMap((group) => group.rows)
    expect(cli.every((row) => row.uses.some(({ use }) => use === 'cli'))).toBe(true)
    expect(catalogGroups(full(), 'de', { query: 'tiket', use: '' }, describe_)).toEqual([])
  })
})

describe('Variablen unter dem Prompt einer Vorlage (Q35)', () => {
  it('bekannt, gilt hier nicht, Baustein und unbekannt; je Name einmal in der Folge im Text', () => {
    const text =
      '{{datei}} {{branch}} {{tickets}} {{tiket-titel}} {{baustein:warten}} {{datei}} {{baustein:gibtsnicht}}'
    expect(promptVariables(text, ['ticket'])).toEqual([
      { name: 'datei', kind: 'variable', id: 'file' },
      { name: 'branch', kind: 'variable', id: 'branch' },
      { name: 'tickets', kind: 'elsewhere', id: 'tickets' },
      { name: 'tiket-titel', kind: 'unknown' },
      { name: 'baustein:warten', kind: 'baustein' },
      { name: 'baustein:gibtsnicht', kind: 'unknown' }
    ])
  })

  it('gilt an einem der Einstiege der Vorlage; ohne Einstieg nur beim Start', () => {
    expect(promptVariables('{{epic}}', ['ticket', 'epic-session'])[0]?.kind).toBe('variable')
    expect(promptVariables('{{epic}}', [])[0]).toEqual({ name: 'epic', kind: 'elsewhere', id: 'epic' })
    expect(promptVariables('{{datum}}', [])[0]?.kind).toBe('variable')
  })

  it('ein Text ohne Platzhalter ergibt keine Liste', () => {
    expect(promptVariables('Nur Text {{ kein name }}', ['ticket'])).toEqual([])
  })
})

describe('Reiter', () => {
  it('Vorlagen · Prompt-Texte · Variablen in dieser Folge', () => {
    expect(TEMPLATES_TABS).toEqual(['templates', 'prompts', 'variables'])
  })
})

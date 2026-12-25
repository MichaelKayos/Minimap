import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { Language } from '@src/shared/i18n'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { fillPrompt } from '@src/shared/workflow/prompt'
import { defaultFor, templateEntries, templatesFor, type SessionTemplate } from '@src/shared/workflow/templates'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'P', 'F', 'B')
const languages: Language[] = ['de', 'en']

const byId = (set: SessionTemplate[], id: string): SessionTemplate => set.find((template) => template.id === id)!

describe('Vorlage „Knapp“ (session-templates/13)', () => {
  it.each(languages)('ist an den Ticket-Einstiegen wählbar und nirgends Standard (%s)', (language) => {
    const set = builtinTemplates(language, config)
    const template = byId(set, 'knapp')
    expect(template.entries).toEqual(['ticket', 'bug-ticket'])
    expect(template.defaults).toEqual([])
    expect('target' in template).toBe(false)
    for (const entry of templateEntries) {
      const offered = templatesFor([], entry, set).some(({ id }) => id === 'knapp')
      expect(offered).toBe(entry === 'ticket' || entry === 'bug-ticket')
      expect(defaultFor([], entry, set)?.id).not.toBe('knapp')
    }
  })

  it('heißt auf Deutsch „Knapp“ und auf Englisch „Concise“', () => {
    expect(byId(builtinTemplates('de', config), 'knapp').name).toBe('Knapp')
    expect(byId(builtinTemplates('en', config), 'knapp').name).toBe('Concise')
  })

  it.each(languages)('beschreibt Umgebung, Ticket und Prüfung mit den Platzhaltern der Sprache (%s)', (language) => {
    const { prompt } = byId(builtinTemplates(language, config), 'knapp')
    const words = language === 'de' ? ['{{datei}}', '{{spezifikation}}'] : ['{{file}}', '{{spec}}']
    for (const word of words) expect(prompt).toContain(word)
    expect(prompt.replace(/\{\{(datei|file|spezifikation|spec)\}\}/g, '')).not.toContain('{{')
    expect(prompt).toMatch(/CLAUDE\.md/)
    expect(prompt).toMatch(/AGENTS\.md/)
    // Knapp: wenige Zeilen, kein Befehl des Projekts „Minimap“ fest eingebaut.
    expect(prompt.split('\n').filter((line) => line.trim())).toHaveLength(3)
    expect(prompt).not.toMatch(/npm |check:fast/)
  })

  it.each(languages)('schreibt weder Weg noch Schritte noch Budgeterinnerungen vor (%s)', (language) => {
    const { prompt } = byId(builtinTemplates(language, config), 'knapp')
    expect(prompt).not.toMatch(/^\s*(\d+[.)]|[-*•])\s/m)
    const forbidden =
      language === 'de'
        ? /budget|schritt|zuerst|danach|anschließend|token|kontext|subagent|\/[a-z-]+ /i
        : /budget|step|first|then|afterwards|token|context window|subagent|\/[a-z-]+ /i
    expect(prompt).not.toMatch(forbidden)
  })

  it.each(languages)('lässt sich für ein Ticket vollständig füllen (%s)', (language) => {
    const { prompt } = byId(builtinTemplates(language, config), 'knapp')
    const ticket = {
      path: '.scratch/a/issues/01-x.md',
      type: 'task',
      status: 'ready-for-agent',
      stage: 'build',
      references: []
    }
    const filled = fillPrompt(
      prompt,
      { kind: 'ticket', ticket, feature: { path: entryPath('.scratch/a'), hasSpec: true } },
      config,
      language
    )
    expect(filled).toContain('.scratch/a/issues/01-x.md')
    expect(filled).not.toContain('{{')
  })

  it('verdrängt keine Standardvorlage und lässt die Datei-Vorlagen unberührt', () => {
    const set = builtinTemplates('de', config)
    expect(defaultFor([], 'ticket', set)?.id).toBe('ticket-bearbeiten')
    expect(defaultFor([], 'bug-ticket', set)?.id).toBe('bug-diagnose')
    const own: SessionTemplate = {
      id: 'eigene',
      origin: 'repo',
      name: 'eigene',
      description: '',
      entries: ['ticket'],
      defaults: [],
      prompt: 'x'
    }
    expect(templatesFor([own], 'ticket', set).map(({ id }) => id)).toEqual(['eigene'])
  })
})

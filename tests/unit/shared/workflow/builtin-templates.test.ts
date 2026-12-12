import { describe, expect, it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import { builtinTemplateIds, builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts, fillPrompt } from '@src/shared/workflow/prompt'
import {
  defaultFor,
  parseTemplate,
  serializeTemplate,
  templateEntries,
  templatesFor,
  type SessionTemplate
} from '@src/shared/workflow/templates'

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

describe('eingebauter Satz', () => {
  it.each(languages)('hat in %s fünfzehn Vorlagen mit stabilen IDs und Herkunft builtin', (language) => {
    const set = builtinTemplates(language, config)
    expect(set.map(({ id }) => id)).toEqual([...builtinTemplateIds])
    expect(
      set.every(({ origin, name, description, prompt }) => origin === 'builtin' && name && description && prompt)
    ).toBe(true)
    expect(set.every(({ defaults, entries }) => defaults.every((entry) => entries.includes(entry)))).toBe(true)
  })

  it('übersetzt Namen und Texte, nicht die IDs', () => {
    const de = builtinTemplates('de', config)
    const en = builtinTemplates('en', config)
    expect(byId(de, 'umsetzen').name).toBe('Umsetzen')
    expect(byId(en, 'umsetzen').name).toBe('Implement')
    expect(byId(de, 'umsetzen').prompt).toContain('{{datei}}')
    expect(byId(en, 'umsetzen').prompt).toContain('{{file}}')
  })

  it.each(languages)('nutzt die Skills im Text (%s)', (language) => {
    const set = builtinTemplates(language, config)
    const skills = {
      grilling: '/grilling',
      umsetzen: '/tdd',
      review: '/code-review',
      'bug-diagnose': '/diagnosing-bugs',
      recherche: '/research',
      'grilling-ohne-ticket': '/grilling',
      'recherche-ohne-ticket': '/research'
    }
    for (const [id, skill] of Object.entries(skills)) expect(byId(set, id).prompt.startsWith(skill)).toBe(true)
  })

  it.each(languages)('legt Standard und Einstiege wie in der Spezifikation fest (%s)', (language) => {
    const set = builtinTemplates(language, config)
    const defaultOf = (entry: (typeof templateEntries)[number]): string | undefined => defaultFor([], entry, set)?.id
    expect(defaultOf('ticket')).toBe('ticket-bearbeiten')
    expect(defaultOf('new-ticket')).toBe('ticket-bearbeiten')
    expect(defaultOf('bug-ticket')).toBe('bug-diagnose')
    expect(defaultOf('new-bug')).toBe('bug-diagnose')
    expect(defaultOf('new-feature')).toBe('feature-klaeren')
    expect(defaultOf('feature-session')).toBe('neue-session')
    expect(defaultOf('epic-session')).toBe('neue-session-epic')
    expect(byId(set, 'feature-testen').defaults).toEqual([])
    expect(byId(set, 'grilling').entries).toEqual(['ticket', 'new-feature'])
    expect(byId(set, 'recherche').entries).toEqual(['ticket', 'new-feature'])
    expect(byId(set, 'review').entries).toEqual(['ticket'])
  })

  it.each(languages)(
    'bietet für „Session ohne Feature“ vier eigene Vorlagen an, keine ist Standard (%s)',
    (language) => {
      const set = builtinTemplates(language, config)
      expect(templatesFor([], 'session', set).map(({ id }) => id)).toEqual([
        'grilling-ohne-ticket',
        'idee-zu-feature',
        'recherche-ohne-ticket',
        'worktree-vorbereiten'
      ])
      expect(defaultFor([], 'session', set)).toBeUndefined()
      for (const id of ['idee-zu-feature', 'worktree-vorbereiten', 'grilling-ohne-ticket', 'recherche-ohne-ticket']) {
        expect(byId(set, id).entries).toEqual(['session'])
        expect(byId(set, id).defaults).toEqual([])
        expect('target' in byId(set, id)).toBe(false)
      }
    }
  )

  it.each(languages)(
    'nutzt in Vorlagen für session nur den Platzhalter der Datei, hinter dem Skill (%s)',
    (language) => {
      const set = templatesFor([], 'session', builtinTemplates(language, config))
      for (const { prompt } of set) {
        expect(prompt.replace(/\{\{(datei|file)\}\}/g, '')).not.toContain('{{')
        // Ein Skill bleibt vorn, auch mit Datei: Sie steht dann hinter ihm.
        const filled = fillPrompt(prompt, { kind: 'session', file: '@docs/notiz.md' }, config, language)
        expect(filled).toContain('@docs/notiz.md')
        if (prompt.startsWith('/')) expect(filled.split(' ')[0]).toBe(prompt.split(' ')[0])
        expect(fillPrompt(prompt, { kind: 'session' }, config, language)).not.toContain('{{')
      }
    }
  )

  it('stellt „Umsetzen“ in die Spalte Nachprüfen, ohne solche Spalte bleibt target weg', () => {
    expect(byId(builtinTemplates('de', config), 'umsetzen').target).toBe('verify')
    const without = { ...config, columns: config.columns.filter(({ id }) => id !== 'verify') }
    expect('target' in byId(builtinTemplates('de', without), 'umsetzen')).toBe(false)
    // Die übrigen Vorlagen setzen kein target; es gilt `sessionTarget`.
    expect(
      builtinTemplates('de', config)
        .filter(({ target }) => target !== undefined)
        .map(({ id }) => id)
    ).toEqual(['umsetzen'])
  })

  it('übernimmt die alten Prompts, wenn welche in der Konfiguration stehen', () => {
    const own = {
      ...config,
      prompt: 'Mein Ticket {{datei}}',
      featurePrompt: 'Mein Feature {{name}}',
      boardPrompt: 'Meine Session {{name}}'
    }
    const set = builtinTemplates('de', own)
    expect(byId(set, 'ticket-bearbeiten').prompt).toBe('Mein Ticket {{datei}}')
    expect(byId(set, 'feature-klaeren').prompt).toBe('Mein Feature {{name}}')
    expect(byId(set, 'feature-testen').prompt).toBe('Meine Session {{name}}')
  })

  it('nimmt die Vorgaben der Sprache, wenn die Konfiguration leer ist oder die Übernahme ausgeschaltet', () => {
    for (const language of languages) {
      for (const set of [
        builtinTemplates(language, { ...config, prompt: ' ', featurePrompt: '', boardPrompt: '' }),
        builtinTemplates(language, { ...config, prompt: 'x', featurePrompt: 'y', boardPrompt: 'z' }, false)
      ]) {
        expect(byId(set, 'ticket-bearbeiten').prompt).toBe(defaultPrompts[language])
        expect(byId(set, 'feature-klaeren').prompt).toBe(defaultFeaturePrompts[language])
        expect(byId(set, 'feature-testen').prompt).toBe(defaultBoardPrompts[language])
      }
    }
  })

  it.each(languages)('lässt sich als Datei schreiben und unverändert lesen (%s)', (language) => {
    for (const template of builtinTemplates(language, config)) {
      const { id, origin: _origin, hash: _hash, ...content } = template
      const read = parseTemplate(id, 'repo', serializeTemplate(content))
      expect(read).toMatchObject({
        id,
        name: template.name,
        entries: template.entries,
        defaults: template.defaults,
        prompt: template.prompt
      })
      expect(read?.target).toBe(template.target)
    }
  })

  it('nutzt je Sprache nur deren Platzhalter und in gemischten Einstiegen nur gemeinsame', () => {
    const de = builtinTemplates('de', config)
    const en = builtinTemplates('en', config)
    for (const [german, english] of [
      ['{{datei}}', '{{file}}'],
      ['{{spezifikation}}', '{{spec}}'],
      ['{{auftrag}}', '{{task}}'],
      ['{{ordner}}', '{{folder}}']
    ]) {
      expect(de.some(({ prompt }) => prompt.includes(english!))).toBe(false)
      expect(en.some(({ prompt }) => prompt.includes(german!))).toBe(false)
    }
    // Grilling und Recherche gelten für Tickets und Features: nur {{ticket}} und die Spezifikation.
    for (const set of [de, en]) {
      for (const id of ['grilling', 'recherche'])
        expect(byId(set, id).prompt).not.toMatch(
          /\{\{(datei|file|auftrag|task|referenzen|references|name|ordner|folder)\}\}/
        )
    }
  })
})

describe('Vorlage „Worktree zusammenführen“ (worktree-management/10)', () => {
  const worktree = { name: 'terminal-35', branch: 'minimap/terminal-35', base: 'main' }

  it.each(languages)('steht nur am Einstieg worktree und ist dort Standard (%s)', (language) => {
    const set = builtinTemplates(language, config)
    const merge = byId(set, 'worktree-zusammenfuehren')
    expect(merge.entries).toEqual(['worktree'])
    expect(merge.defaults).toEqual(['worktree'])
    expect('target' in merge).toBe(false)
    expect(templatesFor([], 'worktree', set).map(({ id }) => id)).toEqual(['worktree-zusammenfuehren'])
    expect(defaultFor([], 'worktree', set)?.id).toBe('worktree-zusammenfuehren')
    // Nicht bei „Neue Session“: Dort gäbe es keinen Worktree für die Platzhalter.
    expect(templatesFor([], 'session', set).map(({ id }) => id)).not.toContain('worktree-zusammenfuehren')
  })

  it('heißt auf Deutsch und Englisch je eigen', () => {
    expect(byId(builtinTemplates('de', config), 'worktree-zusammenfuehren').name).toBe('Worktree zusammenführen')
    expect(byId(builtinTemplates('en', config), 'worktree-zusammenfuehren').name).toBe('Merge worktree')
  })

  it.each(languages)('nennt Worktree, Branch und Basis und nur diese Platzhalter (%s)', (language) => {
    const { prompt } = byId(builtinTemplates(language, config), 'worktree-zusammenfuehren')
    for (const key of ['{{worktree}}', '{{branch}}', '{{base}}']) expect(prompt).toContain(key)
    expect(prompt.replace(/\{\{(worktree|branch|base)\}\}/g, '')).not.toContain('{{')
    const filled = fillPrompt(prompt, { kind: 'worktree', worktree }, config, language)
    expect(filled).toContain('terminal-35')
    expect(filled).toContain('minimap/terminal-35')
    expect(filled).toContain('main')
    expect(filled).not.toContain('{{')
  })

  it('beschreibt die Schritte: Basis übernehmen, Konflikte, prüfen, lokal mergen oder PR nach der Agenten-Datei', () => {
    const de = byId(builtinTemplates('de', config), 'worktree-zusammenfuehren').prompt
    expect(de).toMatch(/Stand von .*übernehmen|Übernimm den aktuellen Stand/)
    expect(de).toContain('Konflikte')
    expect(de).toMatch(/[Pp]rüfe/)
    expect(de).toContain('Pull Request')
    expect(de).toContain('CLAUDE.md')
    expect(de).toContain('frag mich')
    const en = byId(builtinTemplates('en', config), 'worktree-zusammenfuehren').prompt
    expect(en).toContain('conflicts')
    expect(en).toContain('pull request')
    expect(en).toContain('CLAUDE.md')
    expect(en).toContain('ask me')
    // Aufräumen bleibt bei Minimap (Q4, Q17).
    expect(de).toMatch(/[Ll]ösche weder den Worktree noch den Branch/)
    expect(en).toMatch(/[Dd]o not remove the worktree or delete the branch/)
  })

  it.each(languages)('bleibt lesbar ohne Branch und Basis (%s)', (language) => {
    const { prompt } = byId(builtinTemplates(language, config), 'worktree-zusammenfuehren')
    const filled = fillPrompt(
      prompt,
      { kind: 'worktree', worktree: { name: 'w', branch: '', base: '' } },
      config,
      language
    )
    expect(filled).not.toContain('{{')
    // Kein leeres Paar Klammern oder Anführungszeichen, kein doppeltes Leerzeichen.
    expect(filled).not.toMatch(/\(\s*\)|„“|""|`\s*`| {2}/)
  })
})

describe('Vorgabe für leere Einstiege', () => {
  const set = builtinTemplates('de', config)
  const file = (id: string, entries: SessionTemplate['entries']): SessionTemplate => ({
    id,
    origin: 'repo',
    name: id,
    description: '',
    entries,
    defaults: [],
    prompt: 'x'
  })

  it('ohne Dateien bietet jeder Einstieg den eingebauten Satz an', () => {
    for (const entry of templateEntries) {
      expect(templatesFor([], entry, set).length).toBeGreaterThan(0)
      // „Session ohne Feature“ hat keinen Standard: Ihr Hauptknopf startet ohne Vorlage.
      expect(defaultFor([], entry, set)?.origin).toBe(entry === 'session' ? undefined : 'builtin')
    }
  })

  it('gilt nur für Einstiege, die keine Datei anbietet', () => {
    const files = [file('eigene', ['ticket'])]
    expect(templatesFor(files, 'ticket', set).map(({ id }) => id)).toEqual(['eigene'])
    expect(templatesFor(files, 'new-bug', set).map(({ id }) => id)).toEqual(['bug-diagnose'])
    expect(defaultFor(files, 'new-feature', set)?.id).toBe('feature-klaeren')
  })
})

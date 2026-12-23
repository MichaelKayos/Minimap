import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { Language } from '@src/shared/i18n'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fillBausteine } from '@src/shared/template-variables/bausteine'
import { adoptsConfigPrompts, builtinTemplateIds, builtinTemplates } from '@src/shared/workflow/builtin-templates'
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
  it.each(languages)('hat in %s neunzehn Vorlagen mit stabilen IDs und Herkunft builtin', (language) => {
    const set = builtinTemplates(language, config)
    expect(set.map(({ id }) => id)).toEqual([...builtinTemplateIds])
    expect(set).toHaveLength(19)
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
        expect(prompt.replace(/\{\{(datei|file|baustein:[a-z-]+)\}\}/g, '')).not.toContain('{{')
        // Ein Skill bleibt vorn, auch mit Datei: Sie steht dann hinter ihm.
        const filled = fillPrompt(prompt, { kind: 'session', file: '@docs/notiz.md' }, config, language)
        expect(filled).toContain('@docs/notiz.md')
        if (prompt.startsWith('/')) expect(filled.split(' ')[0]).toBe(prompt.split(' ')[0])
        expect(fillPrompt(prompt, { kind: 'session' }, config, language)).not.toContain('{{')
      }
    }
  )

  it.each(languages)(
    '„Clickdummy“ baut die Datei, die das Studio als Clickdummy erkennt (%s, design-studio/08)',
    (language) => {
      const template = byId(builtinTemplates(language, config), 'clickdummy')
      expect(template.name).toBe('Clickdummy')
      expect(template.entries).toEqual(['prototype'])
      expect(template.prompt).toMatch(/\.scratch\/<[a-z]+>\/prototype\/<[a-z]+>\/clickdummy\.html/)
      expect(template.prompt.replace(/\{\{baustein:[a-z-]+\}\}/g, '')).not.toContain('{{')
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
    expect(prompt.replace(/\{\{(worktree|branch|base|baustein:[a-z-]+)\}\}/g, '')).not.toContain('{{')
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

describe('Vorlagen des Autopiloten', () => {
  const autoIds = ['automatisch-umsetzen', 'bug-automatisch-beheben']
  const ticket = (type: string) => ({
    path: '.scratch/a/issues/01-x.md',
    type,
    status: 'ready-for-agent',
    stage: 'build',
    references: []
  })
  const filled = (language: Language, id: string, type: string): string =>
    fillPrompt(
      byId(builtinTemplates(language, config), id).prompt,
      { kind: 'ticket', ticket: ticket(type), feature: { path: entryPath('.scratch/a'), hasSpec: true } },
      config,
      language
    )

  it.each(languages)(
    'bietet je Einstieg eine Vorgabe an, die Standard ist, ohne eigene Zielspalte (%s)',
    (language) => {
      const set = builtinTemplates(language, config)
      expect(templatesFor([], 'auto-ticket', set).map(({ id }) => id)).toEqual(['automatisch-umsetzen'])
      expect(templatesFor([], 'auto-bug-ticket', set).map(({ id }) => id)).toEqual(['bug-automatisch-beheben'])
      expect(defaultFor([], 'auto-ticket', set)?.id).toBe('automatisch-umsetzen')
      expect(defaultFor([], 'auto-bug-ticket', set)?.id).toBe('bug-automatisch-beheben')
      expect(byId(set, 'automatisch-umsetzen')).toMatchObject({ entries: ['auto-ticket'], defaults: ['auto-ticket'] })
      expect(byId(set, 'bug-automatisch-beheben')).toMatchObject({
        entries: ['auto-bug-ticket'],
        defaults: ['auto-bug-ticket']
      })
      // Ohne target wandert das Ticket beim Start wie bei jedem Ticket-Start nach `sessionTarget`.
      for (const id of autoIds) expect('target' in byId(set, id)).toBe(false)
    }
  )

  it.each(languages)('erscheinen an keinem Einstieg mit Klick (%s)', (language) => {
    const set = builtinTemplates(language, config)
    for (const entry of templateEntries.filter((entry) => !entry.startsWith('auto-'))) {
      expect(templatesFor([], entry, set).some(({ id }) => autoIds.includes(id))).toBe(false)
    }
  })

  it('eine Repo-Vorlage für auto-ticket ersetzt nur „Automatisch umsetzen“', () => {
    const set = builtinTemplates('de', config)
    const own: SessionTemplate = {
      id: 'implement-ticket',
      origin: 'repo',
      name: 'Ticket umsetzen mit /implement-ticket',
      description: '',
      entries: ['auto-ticket'],
      defaults: ['auto-ticket'],
      prompt: '/implement-ticket {{datei}}'
    }
    expect(templatesFor([own], 'auto-ticket', set).map(({ id }) => id)).toEqual(['implement-ticket'])
    expect(defaultFor([own], 'auto-ticket', set)?.id).toBe('implement-ticket')
    expect(defaultFor([own], 'auto-bug-ticket', set)?.id).toBe('bug-automatisch-beheben')
    expect(defaultFor([own], 'ticket', set)?.id).toBe('ticket-bearbeiten')
    expect(defaultFor([own], 'bug-ticket', set)?.id).toBe('bug-diagnose')
  })

  it.each(languages)('nutzt die Platzhalter eines Tickets und füllt sie alle (%s)', (language) => {
    const set = builtinTemplates(language, config)
    const words =
      language === 'de'
        ? ['{{datei}}', '{{spezifikation}}', '{{referenzen}}', '{{auftrag}}']
        : ['{{file}}', '{{spec}}', '{{references}}', '{{task}}']
    for (const id of autoIds) {
      for (const word of words) expect(byId(set, id).prompt).toContain(word)
      expect(filled(language, id, id === 'automatisch-umsetzen' ? 'task' : 'bug')).not.toContain('{{')
    }
  })

  it.each(languages)('endet über {{auftrag}} mit Abhaken und der Prüfspalte (%s)', (language) => {
    expect(filled(language, 'automatisch-umsetzen', 'task')).toContain('stage: verify')
    expect(filled(language, 'bug-automatisch-beheben', 'bug')).toContain('stage: verify')
  })

  it('gibt feste Antworten statt Rückfragen: Worktree, Basis HEAD, Push und Draft-PR ohne Merge', () => {
    // Der Absatz zum Worktree und der Bericht sind Bausteine (cli-aufrufe/23).
    for (const id of autoIds) {
      const de = fillBausteine(byId(builtinTemplates('de', config), id).prompt, catalogueTexts('de'))
      for (const word of [
        'Autopilot',
        'Worktree',
        'HEAD',
        'kein Merge',
        'Pushe zuerst',
        'Draft-PR',
        'Subagents',
        'Unklarheit'
      ])
        expect(de).toContain(word)
      const en = fillBausteine(byId(builtinTemplates('en', config), id).prompt, catalogueTexts('en'))
      for (const word of [
        'Autopilot',
        'worktree',
        'HEAD',
        'no merge',
        'Push first',
        'draft PR',
        'subagents',
        'ambiguity'
      ])
        expect(en).toContain(word)
    }
  })

  it('prüft zuerst die Ressourcen, dann in fester Folge: planen, bauen mit schnellen Prüfungen, volle Prüfungen, Review, verbessern, erneut prüfen', () => {
    const markers = {
      de: [
        'freien Speicher und Kerne des Rechners und was andere Sessions schon laufen lassen',
        'nimm weniger Subagents und führe die schweren Prüfungen nacheinander aus',
        'Teile die Arbeit in unabhängige Teile',
        'Subagents parallel',
        'Prüfe dabei nur schnell: Typecheck, Lint und die Tests der berührten Dateien',
        'nie die vollen Prüfungen, E2E oder Coverage',
        'einmal die vollen Prüfungen aus, die CLAUDE.md nennt',
        'frische Reviewer-Subagents parallel',
        'gegen die Abnahmekriterien',
        'gegen die Standards des Projekts',
        'Behebe die schweren',
        'entferne Doppeltes und toten Code',
        'Design oder Clickdummy',
        'die vollen Prüfungen erneut aus',
        'am Ende rot'
      ],
      en: [
        'free memory and cores and what other sessions already run',
        'use fewer subagents and run the heavy checks one after another',
        'Cut the work into independent parts',
        'subagents work in parallel',
        'run only the fast checks: typecheck, lint and the tests of the touched files',
        'never the full checks, E2E or coverage',
        'run the full checks that CLAUDE.md names, once',
        'fresh reviewer subagents review in parallel',
        'against the acceptance criteria',
        'against the project standards',
        'Fix the severe ones',
        'remove duplication and dead code',
        'design or clickdummy',
        'run the full checks again',
        'red at the end'
      ]
    }
    for (const language of languages) {
      for (const id of autoIds) {
        const prompt = byId(builtinTemplates(language, config), id).prompt
        const places = markers[language].map((marker) => prompt.indexOf(marker))
        expect(places.every((place) => place >= 0)).toBe(true)
        expect(places).toEqual([...places].sort((a, b) => a - b))
        // Der Auftrag steht vor den Schritten; Schritt 6 verweist auf sein Ende (Abhaken, Prüfspalte).
        expect(prompt.indexOf(language === 'de' ? '{{auftrag}}' : '{{task}}')).toBeLessThan(places[0]!)
      }
    }
  })

  it('lässt bei rotem Check das Ticket stehen und schreibt die feste Zeile **Check rot:** mit der Ausgabe unter Comments, nach dem Auftrag (Q41)', () => {
    for (const id of autoIds) {
      const de = fillBausteine(byId(builtinTemplates('de', config), id).prompt, catalogueTexts('de'))
      expect(de).toMatch(/am Ende rot[^]*„Comments“[^]*`\*\*Check rot:\*\*`/)
      expect(de.indexOf('am Ende rot')).toBeGreaterThan(de.indexOf('{{auftrag}}'))
      const en = fillBausteine(byId(builtinTemplates('en', config), id).prompt, catalogueTexts('en'))
      // Dieselbe Zeile auf Deutsch: Der Verlauf erkennt nur sie.
      expect(en).toMatch(/red at the end[^]*"Comments"[^]*`\*\*Check rot:\*\*`/)
      expect(en.indexOf('red at the end')).toBeGreaterThan(en.indexOf('{{task}}'))
    }
  })

  it('der Bug wird zuerst mit einem roten Test nachgestellt, dann behoben: gefüllt, über {{auftrag}} (Q25)', () => {
    const de = filled('de', 'bug-automatisch-beheben', 'bug')
    expect(de.indexOf('scheitert')).toBeGreaterThan(-1)
    expect(de.indexOf('scheitert')).toBeLessThan(de.indexOf('Behebe dann'))
    const en = filled('en', 'bug-automatisch-beheben', 'bug')
    expect(en.indexOf('fails')).toBeGreaterThan(-1)
    expect(en.indexOf('fails')).toBeLessThan(en.indexOf('Then fix'))
    // Der Text der Vorlage sagt es nicht ein zweites Mal.
    expect(byId(builtinTemplates('de', config), 'bug-automatisch-beheben').prompt).not.toContain('scheitert')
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

  it('übernimmt die Prompts der Konfiguration, solange keine Datei einen ihrer Einstiege anbietet', () => {
    expect(adoptsConfigPrompts([])).toBe(true)
    // Eine Vorlage nur für den Autopiloten oder für Sessions ohne Feature lässt die übernommenen Texte, wie sie sind.
    expect(adoptsConfigPrompts([file('implement-ticket', ['auto-ticket'])])).toBe(true)
    expect(adoptsConfigPrompts([file('frei', ['session']), file('bug', ['auto-bug-ticket', 'bug-ticket'])])).toBe(true)
    for (const entry of ['ticket', 'new-ticket', 'new-feature', 'feature-session'] as const) {
      expect(adoptsConfigPrompts([file('eigene', [entry])])).toBe(false)
    }
  })

  it('die Einstiege der Übernahme sind die der drei übernehmenden Vorgaben', () => {
    const adopting = ['ticket-bearbeiten', 'feature-klaeren', 'feature-testen'].flatMap((id) => byId(set, id).entries)
    for (const entry of templateEntries) {
      expect(adoptsConfigPrompts([file('eigene', [entry])])).toBe(!adopting.includes(entry))
    }
  })

  it('gilt nur für Einstiege, die keine Datei anbietet', () => {
    const files = [file('eigene', ['ticket'])]
    expect(templatesFor(files, 'ticket', set).map(({ id }) => id)).toEqual(['eigene'])
    expect(templatesFor(files, 'new-bug', set).map(({ id }) => id)).toEqual(['bug-diagnose'])
    expect(defaultFor(files, 'new-feature', set)?.id).toBe('feature-klaeren')
  })

  it('bietet „Clickdummy“ nur „Prototyp erstellen“ im Studio an, auch als angelegte Datei (design-studio/08)', () => {
    expect(templatesFor([], 'prototype', set).map(({ id }) => id)).toEqual(['clickdummy'])
    expect(defaultFor([], 'prototype', set)?.id).toBe('clickdummy')
    // Die allgemeinen Auswahlen (Raster, Board, „Neue Session mit Datei…“) zeigen sie nicht.
    for (const entry of templateEntries.filter((one) => one !== 'prototype')) {
      expect(templatesFor([], entry, set).map(({ id }) => id)).not.toContain('clickdummy')
    }
    // Der Reiter „Vorlagen“ legt sie mit ihren Einstiegen an: Die Datei bleibt beim Studio.
    const seeded = [file('clickdummy', byId(set, 'clickdummy').entries), file('eigene', ['session'])]
    expect(templatesFor(seeded, 'session', set).map(({ id }) => id)).toEqual(['eigene'])
    expect(templatesFor(seeded, 'prototype', set).map(({ id }) => id)).toEqual(['clickdummy'])
  })
})

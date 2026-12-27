import { describe, expect, it } from 'vitest'
import { SECTION_END, SECTION_START, setupTemplateIds, type SetupTemplateId } from '@src/shared/setup/model'
import { builtinSetupTemplates, fillSetupPlaceholders, fillSection } from '@src/shared/setup/templates'
import {
  appendSection,
  planContent,
  sectionOf,
  setupRecord,
  setupRecordText,
  type Probe,
  type ResolvedTemplate
} from '@src/shared/setup/plan'

it.each(['de', 'en'] as const)('erklärt in %s das Urteil der schreibgeschützten Review', (language) => {
  const tracker = builtinSetupTemplates['issue-tracker'].text[language]
  expect(tracker).toContain('  - Prüfung: <Art> · <Erwartung> · <Referenz>')
  expect(tracker).toContain('Review: abnehmen —')
  expect(tracker).toContain('Review: zurückgeben —')
  expect(tracker).toContain(language === 'de' ? 'schreibgeschützt' : 'read-only')
})

it.each([
  ['de', 'Einstellungen › Workflow › Vorlagen › Variablen'],
  ['en', 'Settings › Workflow › Templates › Variables']
] as const)('verweist in %s auf den Katalog der Vorlagenvariablen (cli-aufrufe/38, Q27)', (language, place) => {
  const tracker = builtinSetupTemplates['issue-tracker']
  expect(tracker.version).toBe(4)
  expect(tracker.text[language]).toContain(place)
  // Die Variablen des Katalogs bleiben in der Datei stehen, nur `{{tickets}}` und `{{project}}` setzt die Einrichtung ein.
  expect(fillSetupPlaceholders(tracker.text[language], { project: 'P', tickets: 't' })).toContain('`{{branch}}`')
})

const templates = Object.fromEntries(
  setupTemplateIds.map((id) => [
    id,
    {
      text: fillSetupPlaceholders(builtinSetupTemplates[id].text.de, { project: 'Demo', tickets: 'tickets' }),
      source: 'builtin',
      version: builtinSetupTemplates[id].version
    }
  ])
) as Record<SetupTemplateId, ResolvedTemplate>
templates.agents = { ...templates.agents, text: fillSection(templates.agents.text, templates['agents-section'].text) }

/** Ein Kennzeichen für den Test; das echte (SHA-256) gibt der Hauptprozess mit, siehe `setup.test.ts`. */
const hashText = (text: string): string => `hash:${text.length}:${text}`
const file = (text: string): Probe => ({ kind: 'file', text })
const plan = (files: Record<string, Probe>) => planContent({ templates, files, hash: hashText })
const actions = (files: Record<string, Probe>) =>
  Object.fromEntries(plan(files).steps.map(({ path, action }) => [path, action]))

describe('Platzhalter', () => {
  it('setzt Projektname und Ticket-Ordner ein und lässt andere stehen', () => {
    expect(
      fillSetupPlaceholders('{{project}} in {{tickets}}/ mit {{file}}', { project: 'Nordlicht', tickets: '.scratch' })
    ).toBe('Nordlicht in .scratch/ mit {{file}}')
  })

  it('setzt in die eingebauten Vorlagen beider Sprachen alles ein', () => {
    for (const id of setupTemplateIds) {
      for (const language of ['de', 'en'] as const) {
        const text = fillSetupPlaceholders(builtinSetupTemplates[id].text[language], { project: 'P', tickets: 't' })
        expect(text).not.toMatch(/\{\{(project|tickets)\}\}/)
        expect(text.endsWith('\n')).toBe(true)
      }
    }
    expect(templates['issue-tracker'].text).toContain('`tickets/<feature>/issues/<NN>-<slug>.md`')
    expect(templates.agents.text).toMatch(/^# Demo\n/)
    expect(templates.agents.text).toContain(templates['agents-section'].text)
    expect(templates.agents.text).not.toContain('{{section}}')
  })

  it('bringt keine Minimap-eigenen Bereiche oder Sprachregeln mit', () => {
    for (const id of setupTemplateIds) {
      for (const language of ['de', 'en'] as const) {
        expect(builtinSetupTemplates[id].text[language]).not.toMatch(/app-rahmen|workflow-board|Früher:|German|Deutsch/)
      }
    }
  })
})

describe('Planen', () => {
  it('legt in einem leeren Ordner alles an, AGENTS.md mit Inhalt und CLAUDE.md mit nur @AGENTS.md', () => {
    const { agentFile, steps } = plan({})
    expect(agentFile).toBe('AGENTS.md')
    expect(steps.map(({ path, action }) => [path, action])).toEqual([
      ['AGENTS.md', 'create'],
      ['CLAUDE.md', 'create'],
      ['GLOSSARY.md', 'create'],
      ['docs/agents/issue-tracker.md', 'create'],
      ['docs/agents/triage-labels.md', 'create'],
      ['docs/agents/domain.md', 'create'],
      ['docs/adr/README.md', 'create']
    ])
    expect(steps[1]!.write).toBe('@AGENTS.md\n')
    expect(steps[0]!.write).toContain(SECTION_START)
  })

  it('ergänzt eine vorhandene CLAUDE.md um den Abschnitt und legt AGENTS.md nicht an', () => {
    const { agentFile, steps } = plan({ 'CLAUDE.md': file('# Eigenes\n\nRegeln.\n') })
    expect(agentFile).toBe('CLAUDE.md')
    expect(steps.map(({ path }) => path)).not.toContain('AGENTS.md')
    const claude = steps.find(({ path }) => path === 'CLAUDE.md')!
    expect(claude.action).toBe('section')
    expect(claude.write).toBe(`# Eigenes\n\nRegeln.\n\n${templates['agents-section'].text}`)
    expect(claude.hash).toBe(hashText(templates['agents-section'].text))
  })

  it('ergänzt bei beiden Dateien AGENTS.md und lässt CLAUDE.md unberührt', () => {
    expect(actions({ 'AGENTS.md': file('# A\n'), 'CLAUDE.md': file('@AGENTS.md\nmehr\n') })).toMatchObject({
      'AGENTS.md': 'section',
      'CLAUDE.md': 'skip'
    })
  })

  it('ergänzt nur AGENTS.md, wenn es nur sie gibt', () => {
    const result = plan({ 'AGENTS.md': file('# A\n') })
    expect(result.agentFile).toBe('AGENTS.md')
    expect(result.steps.map(({ path }) => path)).not.toContain('CLAUDE.md')
  })

  it('lässt eine Datei mit Abschnitt unverändert', () => {
    const own = `# A\n\n${templates['agents-section'].text}`
    expect(actions({ 'AGENTS.md': file(own) })['AGENTS.md']).toBe('done')
    const foreign = `# A\n\n${SECTION_START}\nanders\n${SECTION_END}\n`
    const step = plan({ 'AGENTS.md': file(foreign) }).steps[0]!
    expect(step.action).toBe('skip')
    expect(step.write).toBeUndefined()
  })

  // setup-onboarding/03: So stand die CLAUDE.md dieses Repos auf 58c9055, mit eigenem Abschnitt ohne Kennzeichen.
  const ownAgentSkills = [
    '## Agent skills',
    '',
    '### Issue tracker',
    '',
    'Issues live as local markdown files under `.scratch/<area>/`, grouped by product area, one folder each. See `docs/agents/issue-tracker.md`.',
    '',
    '### Triage labels',
    '',
    'Default vocabulary: `needs-triage`, `needs-info`. See `docs/agents/triage-labels.md`.',
    ''
  ].join('\n')

  it('hängt keinen zweiten Abschnitt an eine Agenten-Datei, die schon auf docs/agents/ verweist (setup-onboarding/03)', () => {
    const step = plan({ 'CLAUDE.md': file(ownAgentSkills) }).steps.find(({ path }) => path === 'CLAUDE.md')!
    expect([step.action, step.mode, step.template]).toEqual(['skip', 'skipped', 'agents-section'])
    expect(step.write).toBeUndefined()
    // Auch in CRLF und in AGENTS.md.
    expect(actions({ 'AGENTS.md': file(ownAgentSkills.replace(/\n/g, '\r\n')) })['AGENTS.md']).toBe('skip')
  })

  it('ergänzt eine Agenten-Datei weiter, die docs/agents/ nicht nennt (setup-onboarding/03)', () => {
    expect(actions({ 'CLAUDE.md': file('# Regeln\n\nSiehe docs/README.md und agents/.\n') })['CLAUDE.md']).toBe(
      'section'
    )
  })

  it('überspringt vorhandene Dateien, auch Verweise nach draußen und Ordner', () => {
    expect(
      actions({ 'GLOSSARY.md': file('# Mein Glossar\n'), 'docs/agents/domain.md': { kind: 'other' } })
    ).toMatchObject({
      'GLOSSARY.md': 'skip',
      'docs/agents/domain.md': 'skip',
      'docs/agents/issue-tracker.md': 'create'
    })
  })

  it('erkennt nach einem Abbruch die eigenen Dateien wieder, statt sie als übersprungen zu führen', () => {
    const { steps } = plan({ 'AGENTS.md': file(templates.agents.text), 'GLOSSARY.md': file(templates.glossary.text) })
    expect(steps.map(({ path, action, mode }) => [path, action, mode]).slice(0, 3)).toEqual([
      ['AGENTS.md', 'done', 'file'],
      ['CLAUDE.md', 'create', 'file'],
      ['GLOSSARY.md', 'done', 'file']
    ])
    expect(steps[0]!.hash).toBe(hashText(templates.agents.text))
  })
})

describe('Abschnitt', () => {
  it('behält CRLF und BOM einer vorhandenen Datei', () => {
    const { text, section } = appendSection('\uFEFF# A\r\nText\r\n', `${SECTION_START}\nx\n${SECTION_END}\n`)
    expect(text).toBe(`\uFEFF# A\r\nText\r\n\r\n${SECTION_START}\r\nx\r\n${SECTION_END}\r\n`)
    expect(sectionOf(text)).toBe(section)
  })

  it('ergänzt ein fehlendes Zeilenende und erkennt den eigenen Abschnitt in CRLF wieder', () => {
    const appended = appendSection('# A', templates['agents-section'].text).text
    expect(appended).toBe(`# A\n\n${templates['agents-section'].text}`)
    const crlf = appendSection('# A\r\n', templates['agents-section'].text).text
    expect(actions({ 'AGENTS.md': file(crlf) })['AGENTS.md']).toBe('done')
  })
})

describe('setup.json', () => {
  it('führt je betrachteter Datei einen Eintrag, ohne Datum, mit Kennzeichen nur für Geschriebenes', () => {
    const { agentFile, steps } = plan({ 'CLAUDE.md': file('# C\n'), 'GLOSSARY.md': file('# G\n') })
    const record = setupRecord('1.4.0', 'de', agentFile, steps)
    expect(record).toEqual({
      version: 1,
      minimap: '1.4.0',
      language: 'de',
      agentFile: 'CLAUDE.md',
      files: {
        'CLAUDE.md': {
          template: 'agents-section',
          templateVersion: 2,
          source: 'builtin',
          mode: 'section',
          hash: hashText(templates['agents-section'].text)
        },
        'GLOSSARY.md': { template: 'glossary', templateVersion: 1, source: 'builtin', mode: 'skipped' },
        'docs/agents/issue-tracker.md': {
          template: 'issue-tracker',
          templateVersion: 4,
          source: 'builtin',
          mode: 'file',
          hash: hashText(templates['issue-tracker'].text)
        },
        'docs/agents/triage-labels.md': {
          template: 'triage-labels',
          templateVersion: 2,
          source: 'builtin',
          mode: 'file',
          hash: hashText(templates['triage-labels'].text)
        },
        'docs/agents/domain.md': {
          template: 'domain',
          templateVersion: 1,
          source: 'builtin',
          mode: 'file',
          hash: hashText(templates.domain.text)
        },
        'docs/adr/README.md': {
          template: 'adr-readme',
          templateVersion: 1,
          source: 'builtin',
          mode: 'file',
          hash: hashText(templates['adr-readme'].text)
        }
      }
    })
    const text = setupRecordText(record)
    expect(text.endsWith('}\n')).toBe(true)
    expect(text).toMatch(/^\{\n {2}"version": 1,\n {2}"minimap": "1.4.0",/)
  })
})

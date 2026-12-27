import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { SECTION_START, SETUP_PATH, type SetupPlanItem } from '@src/shared/setup/model'
import { REPO_CONFIG_PATH } from '@src/shared/workflow/model'
import { setupHash } from '@src/shared/text-shape'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { sessionTemplateSeeder } from '@src/main/setup/session-templates'
import { planSetup, runSetup, setupState, type SessionTemplateSeeder, type SetupContext } from '@src/main/setup/setup'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { standardSkillFolders } from '@src/main/workflows'

const hashText = setupHash(sha256OfText)

let temp: string
let environment: AbsolutePath
let context: SetupContext

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-setup-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))

/** Der Ordner der Benutzervorlagen dieses Falls. */
let userTemplatesFolder: string

let counter = 0
beforeEach(async () => {
  counter++
  environment = absolutePath(join(temp, `Projekt${counter}`))
  await mkdir(environment, { recursive: true })
  const folder = join(temp, `user-${counter}`, 'setup-templates')
  userTemplatesFolder = folder
  context = {
    userTemplatePath: (name) => absolutePath(join(folder, name)),
    appVersion: '1.4.0',
    language: 'de'
  }
})

const read = (path: string): Promise<string> => readFile(join(environment, ...path.split('/')), 'utf8')
const record = async (): Promise<
  Record<string, unknown> & { files: Record<string, { mode: string; source: string; hash?: string }> }
> => JSON.parse(await read(SETUP_PATH))

describe('Einrichtung ausführen', () => {
  it('richtet einen leeren Ordner ein, mit dem gewählten Ticket-Ordner und Projektnamen', async () => {
    const plan = await planSetup(environmentFiles, environment, 'tickets', context)
    expect(plan).toMatchObject({ kind: 'ready', root: 'tickets', rootLocked: false })
    // Planen schreibt nichts.
    expect(await readdir(environment)).toEqual([])

    const result = await runSetup(environmentFiles, environment, 'tickets', context)
    expect(result).toMatchObject({
      kind: 'done',
      created: [
        'AGENTS.md',
        'CLAUDE.md',
        'GLOSSARY.md',
        'docs/agents/issue-tracker.md',
        'docs/agents/triage-labels.md',
        'docs/agents/domain.md',
        'docs/adr/README.md',
        'tickets/erste-schritte/spec.md',
        'tickets/erste-schritte/issues/01-einrichtung-pruefen.md',
        'tickets',
        REPO_CONFIG_PATH,
        SETUP_PATH
      ]
    })
    // Die erste Nachricht der Einrichtungs-Session, mit eingesetzten Platzhaltern.
    const prompt = result.kind === 'done' ? result.initPrompt : ''
    expect(prompt).toContain(`Projekt${counter}`)
    expect(prompt).toContain('`tickets/`')
    expect(prompt).not.toContain('{{')
    // Die Einrichtungs-Session hängt an diesem Ticket.
    expect(result).toMatchObject({ ticket: 'tickets/erste-schritte/issues/01-einrichtung-pruefen.md' })
    expect(await read('CLAUDE.md')).toBe('@AGENTS.md\n')
    expect(await read('AGENTS.md')).toContain(`# Projekt${counter}`)
    expect(await read('docs/agents/issue-tracker.md')).toContain('`tickets/`')
    expect(JSON.parse(await read(REPO_CONFIG_PATH))).toMatchObject({ version: 1, root: 'tickets' })
    expect(await readdir(join(environment, 'tickets'))).toEqual(['erste-schritte'])
    expect(await read('tickets/erste-schritte/spec.md')).toMatch(
      new RegExp(`^---\ntitle: "Erste Schritte"\ndescription: "Projekt${counter} `)
    )
    const ticket = await read('tickets/erste-schritte/issues/01-einrichtung-pruefen.md')
    expect(ticket.startsWith('# 01: Einrichtung prüfen\n')).toBe(true)
    expect(ticket).toContain('**Status:** ready-for-human\n')
    expect(ticket).toContain('## Abnahmekriterien\n')
    // Die neue Agenten-Datei enthält den Abschnitt, damit eine spätere Einrichtung ihn findet.
    expect(await read('AGENTS.md')).toContain(SECTION_START)
    expect((await read('docs/adr/README.md')).startsWith('# Architekturentscheidungen\n')).toBe(true)
    const setup = await record()
    expect(setup).toMatchObject({ version: 1, minimap: '1.4.0', language: 'de', agentFile: 'AGENTS.md' })
    // Byte für Byte der Wert von vor architecture/43, als hashText in setup/plan noch selbst rechnete.
    expect(setup.files['CLAUDE.md']).toEqual({
      template: 'claude-import',
      templateVersion: 1,
      source: 'builtin',
      mode: 'file',
      hash: 'sha256:336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49'
    })
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: true, newer: false })
    expect(await planSetup(environmentFiles, environment, undefined, context)).toEqual({
      kind: 'configured',
      newer: false
    })
  })

  it('schreibt Englisch in der Sprache der App', async () => {
    await runSetup(environmentFiles, environment, undefined, { ...context, language: 'en' })
    expect(await read('docs/agents/issue-tracker.md')).toMatch(/^# Issue tracker/)
    expect(await read('.scratch/getting-started/issues/01-check-the-setup.md')).toMatch(/^# 01: Check the setup\n/)
    expect((await record())['language']).toBe('en')
    expect(JSON.parse(await read(REPO_CONFIG_PATH)).root).toBe('.scratch')
  })

  it('ergänzt eine vorhandene CLAUDE.md und lässt vorhandene Dateien byte-gleich', async () => {
    const glossary = '\uFEFF# Mein Glossar\r\n'
    await writeFile(join(environment, 'CLAUDE.md'), '# Regeln\r\n')
    await writeFile(join(environment, 'GLOSSARY.md'), glossary)
    const result = await runSetup(environmentFiles, environment, undefined, context)
    expect(result.kind).toBe('done')
    const claude = await read('CLAUDE.md')
    expect(claude.startsWith('# Regeln\r\n\r\n<!-- minimap:start -->\r\n')).toBe(true)
    expect(await readFile(join(environment, 'GLOSSARY.md'), 'utf8')).toBe(glossary)
    await expect(read('AGENTS.md')).rejects.toThrow()
    const setup = await record()
    expect(setup['agentFile']).toBe('CLAUDE.md')
    expect(setup.files['CLAUDE.md']!.mode).toBe('section')
    expect(setup.files['GLOSSARY.md']).toEqual({
      template: 'glossary',
      templateVersion: 1,
      source: 'builtin',
      mode: 'skipped'
    })
    expect(setup.files['AGENTS.md']).toBeUndefined()
  })

  it('lässt eine vorhandene workflow.json unverändert und nimmt ihren Ticket-Ordner', async () => {
    const workflow = '{\n  "version": 1,\n  "root": "issues"\n}\n'
    await mkdir(join(environment, '.minimap'))
    await writeFile(join(environment, ...REPO_CONFIG_PATH.split('/')), workflow)
    expect(await planSetup(environmentFiles, environment, 'anders', context)).toMatchObject({
      kind: 'ready',
      root: 'issues',
      rootLocked: true
    })
    await runSetup(environmentFiles, environment, 'anders', context)
    expect(await read(REPO_CONFIG_PATH)).toBe(workflow)
    expect(await read('docs/agents/issue-tracker.md')).toContain('`issues/`')
  })

  it('weist einen Ticket-Ordner wie den Basisordner des Boards ab', async () => {
    expect(await planSetup(environmentFiles, environment, '../draußen', context)).toEqual({
      kind: 'invalid',
      problem: 'outside'
    })
    expect(await planSetup(environmentFiles, environment, 'a/con', context)).toEqual({
      kind: 'invalid',
      problem: 'unsupported'
    })
    await writeFile(join(environment, 'datei'), '')
    expect(await runSetup(environmentFiles, environment, 'datei', context)).toEqual({
      kind: 'invalid',
      problem: 'not-folder'
    })
    expect(await readdir(environment)).toEqual(['datei'])
  })

  it('verändert eine setup.json mit neuerer Fassung nicht', async () => {
    const newer = '{ "version": 2 }\n'
    await mkdir(join(environment, '.minimap'))
    await writeFile(join(environment, ...SETUP_PATH.split('/')), newer)
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: true, newer: true })
    expect(await runSetup(environmentFiles, environment, undefined, context)).toEqual({
      kind: 'configured',
      newer: true
    })
    expect(await read(SETUP_PATH)).toBe(newer)
    expect(await readdir(environment)).toEqual(['.minimap'])
  })
})

describe('Erstes Feature', () => {
  it('legt kein erstes Feature an, wenn der Ticket-Ordner schon eines hat', async () => {
    await mkdir(join(environment, '.scratch', 'board'), { recursive: true })
    const plan = await planSetup(environmentFiles, environment, undefined, context)
    expect(plan.kind === 'ready' && plan.items.some(({ path }) => path.includes('erste-schritte'))).toBe(false)
    // Ohne eigenes Ticket hängt die Einrichtungs-Session an keinem.
    expect(await runSetup(environmentFiles, environment, undefined, context)).not.toHaveProperty('ticket')
    expect(await readdir(join(environment, '.scratch'))).toEqual(['board'])
    expect(Object.keys((await record()).files).some((path) => path.startsWith('.scratch/'))).toBe(false)
  })

  it('nimmt eine Benutzervorlage für die Einrichtungs-Session', async () => {
    await mkdir(userTemplatesFolder, { recursive: true })
    await writeFile(join(userTemplatesFolder, 'init-session.md'), 'Prüfe {{project}} mit {{tickets}}.')
    const result = await runSetup(environmentFiles, environment, undefined, context)
    expect(result).toMatchObject({ kind: 'done', initPrompt: `Prüfe Projekt${counter} mit .scratch.\n` })
  })
})

describe('Benutzervorlagen', () => {
  it('nimmt eine gleichnamige Vorlage aus dem Benutzerdatenordner, die sprachgebundene zuerst', async () => {
    await mkdir(userTemplatesFolder, { recursive: true })
    await writeFile(join(userTemplatesFolder, 'glossary.md'), '# Glossar für {{project}}\n')
    await writeFile(join(userTemplatesFolder, 'domain.md'), 'allgemein\n')
    await writeFile(join(userTemplatesFolder, 'domain.de.md'), 'deutsch für {{tickets}}\n')
    await writeFile(join(userTemplatesFolder, 'agents-section.md'), 'Siehe {{tickets}}.\n')
    await writeFile(join(environment, 'AGENTS.md'), '# A\n')
    await runSetup(environmentFiles, environment, undefined, context)
    expect(await read('GLOSSARY.md')).toBe(`# Glossar für Projekt${counter}\n`)
    expect(await read('docs/agents/domain.md')).toBe('deutsch für .scratch\n')
    // Ein Abschnitt ohne Kennzeichen bekommt sie, damit eine spätere Einrichtung ihn findet.
    expect(await read('AGENTS.md')).toBe('# A\n\n<!-- minimap:start -->\nSiehe .scratch.\n<!-- minimap:end -->\n')
    const setup = await record()
    expect(setup.files['GLOSSARY.md']!.source).toBe('user')
    expect(setup.files['docs/agents/issue-tracker.md']!.source).toBe('builtin')
    expect(setup.files['AGENTS.md']!.source).toBe('user')
  })
})

describe('Abbruch und Fortsetzen', () => {
  it('legt ohne Erfolg keine setup.json an und setzt beim nächsten Lauf fort', async () => {
    let fail = true
    const seeder: SessionTemplateSeeder = {
      plan: () => Promise.resolve([{ path: '.minimap/templates/a.md', action: 'create' }]),
      seed: () =>
        Promise.resolve(
          fail
            ? { kind: 'failed', path: '.minimap/templates/a.md', fileReason: 'denied', created: [], filesExist: false }
            : { kind: 'done', created: ['.minimap/templates/a.md'], filesExist: true }
        )
    }
    const first = await runSetup(environmentFiles, environment, undefined, { ...context, sessionTemplates: seeder })
    expect(first).toMatchObject({
      kind: 'failed',
      path: '.minimap/templates/a.md',
      reason: 'error',
      fileReason: 'denied'
    })
    expect(first).not.toHaveProperty('message')
    expect(first.kind === 'failed' && first.created).toContain('AGENTS.md')
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: false })

    const agents = await read('AGENTS.md')
    const plan = await planSetup(environmentFiles, environment, undefined, { ...context, sessionTemplates: seeder })
    expect(plan.kind === 'ready' && plan.items.map(({ path, action }) => [path, action])).toEqual([
      ['AGENTS.md', 'done'],
      ['CLAUDE.md', 'done'],
      ['GLOSSARY.md', 'done'],
      ['docs/agents/issue-tracker.md', 'done'],
      ['docs/agents/triage-labels.md', 'done'],
      ['docs/agents/domain.md', 'done'],
      ['docs/adr/README.md', 'done'],
      ['.scratch/erste-schritte/spec.md', 'done'],
      ['.scratch/erste-schritte/issues/01-einrichtung-pruefen.md', 'done'],
      ['.scratch', 'skip'],
      ['.minimap/templates/a.md', 'create'],
      [REPO_CONFIG_PATH, 'create'],
      [SETUP_PATH, 'create']
    ])
    fail = false
    const second = await runSetup(environmentFiles, environment, undefined, { ...context, sessionTemplates: seeder })
    expect(second).toMatchObject({ kind: 'done', created: ['.minimap/templates/a.md', REPO_CONFIG_PATH, SETUP_PATH] })
    // Mit Vorlagen-Dateien stehen die Prompts nicht in workflow.json (session-templates/04).
    expect(JSON.parse(await read(REPO_CONFIG_PATH)).prompt).toBeUndefined()
    expect(await read('AGENTS.md')).toBe(agents)
    // Die Dateien des ersten Laufs bleiben „angelegt“, mit Kennzeichen.
    expect((await record()).files['AGENTS.md']).toMatchObject({ mode: 'file', hash: hashText(agents) })
  })

  it('nennt, was vor einem Fehler schon angelegt wurde, und setzt danach fort', async () => {
    // Eine Datei `docs` lässt `docs/agents/` nicht entstehen, auf jedem System.
    await writeFile(join(environment, 'docs'), 'kein Ordner')
    const result = await runSetup(environmentFiles, environment, undefined, context)
    expect(result).toMatchObject({
      kind: 'failed',
      path: 'docs/agents/issue-tracker.md',
      reason: 'error',
      created: ['AGENTS.md', 'CLAUDE.md', 'GLOSSARY.md']
    })
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: false })
    await rm(join(environment, 'docs'))
    expect(await runSetup(environmentFiles, environment, undefined, context)).toMatchObject({
      kind: 'done',
      created: [
        'docs/agents/issue-tracker.md',
        'docs/agents/triage-labels.md',
        'docs/agents/domain.md',
        'docs/adr/README.md',
        '.scratch/erste-schritte/spec.md',
        '.scratch/erste-schritte/issues/01-einrichtung-pruefen.md',
        '.scratch',
        REPO_CONFIG_PATH,
        SETUP_PATH
      ]
    })
    expect(new Set(Object.values((await record()).files).map(({ mode }) => mode))).toEqual(new Set(['file']))
  })
})

describe('Verweise', () => {
  it('schreibt nichts über einen Verweis aus dem Ordner hinaus', async () => {
    const outside = join(temp, `draußen-${counter}`)
    await mkdir(outside)
    await symlink(outside, join(environment, 'docs'), 'junction')
    await symlink(outside, join(environment, '.minimap'), 'junction')
    const plan = await planSetup(environmentFiles, environment, undefined, context)
    expect(
      plan.kind === 'ready' && plan.items.filter(({ path }) => path.startsWith('docs/')).map(({ action }) => action)
    ).toEqual(['skip', 'skip', 'skip', 'skip'])
    const result = await runSetup(environmentFiles, environment, undefined, context)
    expect(result).toMatchObject({ kind: 'failed', path: REPO_CONFIG_PATH, reason: 'outside' })
    expect(await readdir(outside)).toEqual([])
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: false })
  })

  it('weist einen Ticket-Ordner hinter einem Verweis nach draußen ab', async () => {
    const outside = join(temp, `außen-${counter}`)
    await mkdir(outside)
    await symlink(outside, join(environment, 'link'), 'junction')
    expect(await planSetup(environmentFiles, environment, 'link/tickets', context)).toEqual({
      kind: 'invalid',
      problem: 'outside'
    })
    expect(await planSetup(environmentFiles, environment, 'link', context)).toEqual({
      kind: 'invalid',
      problem: 'outside'
    })
  })
})

it('kennt den Abschnitt am Kennzeichen', () => {
  expect(SECTION_START).toBe('<!-- minimap:start -->')
})

describe('Startvorlagen (session-templates/04)', () => {
  const seeder = sessionTemplateSeeder(environmentFiles, 'de')
  const own = '---\nname: Eigene\n---\nmein Prompt\n'
  let templates: SetupPlanItem[]

  // Die Vorschau gehört zur Vorbereitung. Die Einrichtung prüft alle Dateien selbst noch einmal.
  beforeEach(async () => {
    const plan = await planSetup(environmentFiles, environment, undefined, { ...context, sessionTemplates: seeder })
    templates = plan.kind === 'ready' ? plan.items.filter(({ kind }) => kind === 'template') : []
    expect(templates.length).toBeGreaterThan(0)
    await mkdir(join(environment, '.minimap', 'templates'), { recursive: true })
    await writeFile(join(environment, ...templates[0]!.path.split('/')), own)
  })

  it('legt die Startvorlagen an und lässt eine vorhandene unverändert', async () => {
    const [first, ...rest] = templates
    const result = await runSetup(environmentFiles, environment, undefined, { ...context, sessionTemplates: seeder })
    expect(result.kind).toBe('done')
    expect(await read(first!.path)).toBe(own)
    for (const { path } of rest) expect(result.kind === 'done' && result.created).toContain(path)
    expect(JSON.parse(await read(REPO_CONFIG_PATH)).prompt).toBeUndefined()
    // `setup.json` führt die Startvorlagen nicht auf: Ihre Fassung regelt session-templates/04.
    expect(Object.keys((await record()).files).some((path) => path.startsWith('.minimap/'))).toBe(false)
  })
})

describe('setup.json mit BOM', () => {
  it('liest die Version auch bei einer Marke am Anfang', async () => {
    await mkdir(join(environment, '.minimap'), { recursive: true })
    await writeFile(join(environment, SETUP_PATH), '﻿' + JSON.stringify({ version: 2, minimap: '9.9.9', files: {} }))
    expect(await setupState(environmentFiles, environment)).toEqual({ configured: true, newer: true })
  })
})

describe('Kennzeichen in setup.json', () => {
  it('bleibt Byte für Byte, was es vor architecture/43 war: sha256 über den Text in UTF-8', () => {
    expect(hashText('@AGENTS.md\n')).toBe('sha256:336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49')
    expect(hashText('# Glossar\r\n\r\nUmgebung – ein Ordner mit Größe\r\n')).toBe(
      'sha256:2e6934ae4c8c484a8ecd6d513121023fcba4ffe4fb448c9fc1b94d0d43d9c3ad'
    )
  })
})

describe('Standard-Skill minimap-tickets (setup-onboarding/07)', () => {
  const skills = { standardSkills: standardSkillFolders(environmentFiles) }

  it('schreibt ohne Haken nichts unter .claude/ und .agents/, auch mit den Skill-Ordnern im Zusammenbau', async () => {
    const plan = await planSetup(environmentFiles, environment, undefined, { ...context, ...skills })
    expect(plan.kind === 'ready' && plan.items.filter(({ kind }) => kind === 'skill')).toEqual([])
    expect(await runSetup(environmentFiles, environment, undefined, { ...context, ...skills })).toMatchObject({
      kind: 'done'
    })
    expect((await readdir(environment)).filter((name) => name === '.claude' || name === '.agents')).toEqual([])
  })

  it('legt mit Haken beide Ordner an, vor setup.json', async () => {
    const chosen = { ...context, ...skills, ticketsSkill: true }
    const plan = await planSetup(environmentFiles, environment, undefined, chosen)
    expect(plan.kind === 'ready' && plan.items.filter(({ kind }) => kind === 'skill')).toEqual([
      { path: '.claude/skills/minimap-tickets', kind: 'skill', action: 'create' },
      { path: '.agents/skills/minimap-tickets', kind: 'skill', action: 'create' }
    ])
    const result = await runSetup(environmentFiles, environment, undefined, chosen)
    const created = result.kind === 'done' ? result.created : []
    expect(created.slice(-4)).toEqual([
      '.claude/skills/minimap-tickets',
      '.agents/skills/minimap-tickets',
      REPO_CONFIG_PATH,
      SETUP_PATH
    ])
    expect(await read('.agents/skills/minimap-tickets/SKILL.md')).toContain('](../../../AGENTS.md)')
  })
})

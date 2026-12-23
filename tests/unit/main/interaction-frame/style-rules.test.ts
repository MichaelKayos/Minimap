// Ticket 48: Designregeln einer beantworteten Stilauswahl über den echten App-Rahmen, mit Dateien im Speicher statt
// einer echten Projektdatei. Ins Projekt erst nach der Vorschau (Übernahme aus Ticket 38, `DESIGN.md`), ins Studio
// als neuer Prototyp ohne Quelle (Weg aus Ticket 20). Abbrechen lässt jede Datei, wie sie war. Dazu der Verlauf aus
// Ticket 17: Ein Vorschlag des Agenten und eine Wiederherstellung ergeben neue Fassungen, der Entwurf mit seinen
// Fixierungen wandert mit.
import { readFileSync } from 'node:fs'
import style from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createDocumentAdoption, createInteractionFrame, createStyleRules } from '@src/main/interaction-frame'
import { createStudioExchange } from '@src/main/interaction-frame/studio-exchange'
import { createStoredController } from '@src/main/interaction-mcp'
import { createPrototype, prototypeEntry } from '@src/main/studio'
import { absolutePath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { STYLE_VALUES } from '@src/shared/interactions/quick/style'
import { STYLE_COLORS } from '@src/shared/interactions/quick/style-rules'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { memoryFiles } from '../../../fakes/memory-files'
import { sessionA } from '../interaction-mcp/harness'
import { studioProjectFiles } from '../../../fakes/studio-project-files'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const decoder = new TextDecoder()
const EXISTING = '# Gestaltung\n\nEigene Regeln des Teams.\n'
const rules = () => de.interactions.styleChecks.rules

async function started(files = memoryFiles({ 'DESIGN.md': EXISTING })) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({ tool: 'create_interaction', input: style.example })
  const adoption = createDocumentAdoption({
    files,
    words: () => de.interactions.adoption.record,
    styleWords: rules
  })
  const interaction = () => controller.book().interactions[I1]!
  const text = (path = 'DESIGN.md') => {
    const bytes = files.contents().get(path)
    return bytes && decoder.decode(bytes)
  }
  return { controller, frame, tool, adoption, interaction, files, text }
}

async function answered(files?: ReturnType<typeof memoryFiles>) {
  const app = await started(files)
  app.frame.select(fakePage(1), I1, { version: 1, values: style.answer })
  app.frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), values: style.answer })
  return app
}

describe('Designregeln ins Projekt', () => {
  it('zeigt die geplante Änderung an DESIGN.md als Diff, schreibt dabei nichts und lässt fremden Text stehen', async () => {
    const app = await answered()
    const before = await app.files.readText(absolutePath(ENV), 'DESIGN.md' as never)
    const preview = await app.adoption.preview(app.interaction(), 1)
    expect(preview).toMatchObject({ kind: 'spec', path: 'DESIGN.md', adopted: false })
    const added = 'diff' in preview ? preview.diff.hunks.flatMap((hunk) => hunk.lines) : []
    expect(added.filter((line) => line.kind === 'added').map((line) => line.text)).toContain(
      '- Farbwelt: Tinte (fixiert)'
    )
    expect(added.some((line) => line.kind === 'removed')).toBe(false)
    // Abbrechen heißt, nicht zu übernehmen: Inhalt und Stand der Datei bleiben gleich.
    expect(app.text()).toBe(EXISTING)
    expect(await app.files.readText(absolutePath(ENV), 'DESIGN.md' as never)).toEqual(before)
  })

  it('schreibt nach Bestätigung genau einen Abschnitt; eine Wiederholung schreibt nichts', async () => {
    const app = await answered()
    const preview = await app.adoption.preview(app.interaction(), 1)
    const fileVersion = 'fileVersion' in preview ? preview.fileVersion : null
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion })).toEqual({ written: true })
    const text = app.text()!
    expect(text.startsWith(EXISTING.trimEnd())).toBe(true)
    expect(text).toContain('<!-- minimap:interaction:i1 -->')
    expect(text).toContain('## Designregeln: Wochenbericht des Pilotteams')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion })).toEqual({ written: false })
    expect(app.text()).toBe(text)
  })

  it('legt eine fehlende DESIGN.md neu an, aber nur, wenn sie noch fehlt', async () => {
    const app = await answered(memoryFiles({}))
    const preview = await app.adoption.preview(app.interaction(), 1)
    expect(preview).toMatchObject({ path: 'DESIGN.md', fileVersion: null })
    await app.files.writeText(absolutePath(ENV), 'DESIGN.md' as never, '# Von Hand\n', 'any')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toMatchObject({
      reason: 'conflict'
    })
    expect(app.text()).toBe('# Von Hand\n')
  })

  it('schreibt nicht, wenn sich die Datei seit der Vorschau geändert hat', async () => {
    const app = await answered()
    const preview = await app.adoption.preview(app.interaction(), 1)
    const fileVersion = 'fileVersion' in preview ? preview.fileVersion : null
    await app.files.writeText(absolutePath(ENV), 'DESIGN.md' as never, `${EXISTING}Neu.\n`, 'any')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion })).toMatchObject({
      reason: 'conflict',
      path: '/fileVersion'
    })
    expect(app.text()).toBe(`${EXISTING}Neu.\n`)
  })

  it('übernimmt nur eine gesendete Antwort, nie einen Entwurf', async () => {
    const app = await started()
    app.frame.select(fakePage(1), I1, { version: 1, values: style.answer })
    expect(await app.adoption.preview(app.interaction(), 1)).toMatchObject({ reason: 'conflict' })
    expect(app.text()).toBe(EXISTING)
  })

  it('übernimmt keine Freigaben der Frage: Der Abschnitt enthält nur Katalogwörter, Werte und eigene Farben', async () => {
    const app = await answered()
    const preview = await app.adoption.preview(app.interaction(), 1)
    const fileVersion = 'fileVersion' in preview ? preview.fileVersion : null
    await app.adoption.adopt(app.interaction(), { version: 1, fileVersion })
    const section = app.text()!.slice(EXISTING.length)
    expect(section).not.toMatch(/files|network|grant|Freigabe|Recht|http|url\(|@font-face|Inter\b|JetBrains/)
  })
})

describe('Designregeln ins Studio', () => {
  function studio(app: Awaited<ReturnType<typeof started>>) {
    const project = studioProjectFiles()
    let random = 0
    const exchange = createStudioExchange({
      now: () => T0,
      random: (bytes) => new Uint8Array(bytes).fill(++random),
      files: project.port,
      snapshots: { files: async () => ({ reason: 'missing' }) },
      versions: (id) => app.controller.versions(id),
      sessionOf: () => undefined,
      boundCaller: () => undefined,
      create: async () => ({ reason: 'unsupported' }) as never,
      words: () => ({ ...de.studioExchange, untitled: 'Ohne Titel' }),
      studio: { createPrototype, prototypeEntry }
    })
    return { project, rules: createStyleRules({ studio: exchange, words: rules }) }
  }

  it('zeigt die neue Datei als Vorschau und legt dabei nichts an', async () => {
    const app = await answered()
    const { project, rules: styleRules } = studio(app)
    const preview = styleRules.preview(app.interaction(), 1)
    expect(preview).toMatchObject({ path: '.minimap/studio/imports/' })
    // Abbrechen heißt, `toStudio` nicht zu rufen: kein Ordner, keine Datei.
    expect(project.files.size).toBe(0)
    expect(project.folders.size).toBe(0)
  })

  it('legt nach Bestätigung einen Prototyp ohne Quelle mit DESIGN.md und Herkunft an', async () => {
    const app = await answered()
    const { project, rules: styleRules } = studio(app)
    const made = await styleRules.toStudio(app.interaction(), 1, absolutePath(ENV))
    if ('reason' in made) throw new Error(made.reason)
    const design = `.minimap/studio/imports/${made.prototypeId}/DESIGN.md`
    expect(project.text(design)).toContain('- Farbwelt: Tinte (fixiert)')
    const file = JSON.parse(project.text(`.minimap/studio/prototypes/${made.prototypeId}.json`))
    expect(file).toMatchObject({ source: null, origin: { interaction_id: 'i1', version: 1 } })
    expect([...project.files.keys()].sort()).toEqual([design, `.minimap/studio/prototypes/${made.prototypeId}.json`])
  })

  it('übergibt keinen unbeantworteten Stand und keine andere Fassung', async () => {
    const app = await started()
    const { project, rules: styleRules } = studio(app)
    expect(styleRules.preview(app.interaction(), 1)).toMatchObject({ reason: 'conflict' })
    expect(await styleRules.toStudio(app.interaction(), 2, absolutePath(ENV))).toMatchObject({ reason: 'conflict' })
    expect(project.files.size).toBe(0)
  })
})

describe('Stilauswahl im Verlauf (Ticket 17)', () => {
  it('trägt den Entwurf mit Fixierungen in den Vorschlag des Agenten und in die Wiederherstellung', async () => {
    const app = await started()
    app.frame.select(fakePage(1), I1, { version: 1, values: style.answer })
    const renamed = {
      ...style.example.content,
      directions: style.example.content.directions.map((direction) =>
        direction.id === 'grid' ? { ...direction, label: 'Raster neu', density: 'airy' } : direction
      )
    }
    const update = { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: renamed }
    expect(await app.tool({ tool: 'update_interaction', input: update })).toMatchObject({ value: { version: 2 } })
    const carried = app.frame.items(ENV)[0]
    expect(carried).toMatchObject({ version: 2, values: { palette: 'ink', locked: ['palette'] } })
    expect(app.controller.restoreVersion(I1, 1, 2)).toMatchObject({ value: { version: 3 } })
    expect(app.interaction()).toMatchObject({ version: 3, restoredFrom: 1 })
    expect(app.frame.items(ENV)[0]).toMatchObject({ version: 3, values: { palette: 'ink', locked: ['palette'] } })
  })
})

describe('Stilauswahl: Vorschlag ohne die gewählte Richtung', () => {
  it('setzt den Entwurf auf die erste Richtung um; die fixierte Farbwelt bleibt, der Entwurf ist neu zu prüfen', async () => {
    const app = await started()
    app.frame.select(fakePage(1), I1, { version: 1, values: style.answer })
    const without = {
      ...style.example.content,
      directions: style.example.content.directions.filter((direction) => direction.id !== 'journal')
    }
    const update = { requestKey: 'u2', interactionId: 'i1', baseVersion: 1, content: without }
    expect(await app.tool({ tool: 'update_interaction', input: update })).toMatchObject({ value: { version: 2 } })
    expect(app.frame.items(ENV)[0]).toMatchObject({
      version: 2,
      values: { directionId: 'studio', layout: 'dashboard', palette: 'ink', locked: ['palette'], target: 'heading' },
      recheck: ['values']
    })
  })
})

describe('Farben der Designregeln und der Prüfung', () => {
  const tokens = readFileSync('src/renderer/src/styles/tokens.css', 'utf8')

  it.each(STYLE_VALUES.palette.map((palette) => [palette] as const))(
    'nimmt die Farben der Farbwelt %s aus tokens.css',
    (palette) => {
      for (const key of ['ground', 'text', 'accent'] as const)
        expect(tokens).toContain(`--style-${palette}-${key}: ${STYLE_COLORS[palette][key]};`)
    }
  )
})

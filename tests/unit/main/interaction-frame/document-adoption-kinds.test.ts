// Ticket 38: Der Diff-Weg aus 16 für Ticket, ADR, Konfiguration und Entscheidungsprotokoll. Die Vorschau nennt Art,
// Ziel und Fassung und schreibt nichts; ein konkurrierender Stand wird abgelehnt, der Entwurf bleibt; eine erneute
// Zustellung legt keinen zweiten Eintrag an. Gesperrte Ziele (Konfiguration von Claude Code) bleiben unberührt.
import { describe, expect, it } from 'vitest'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { memoryFiles } from '../../../fakes/memory-files'
import { answeredRound, pilot, pilotAnswers } from './adoption-harness'

const ENV = '/projekt' as AbsolutePath
const decoder = new TextDecoder()

interface Case {
  name: string
  document: { kind: string; path: string; pointer?: string }
  before: string | undefined
  /** Woran man den einen Eintrag im Ergebnis erkennt. */
  entry: RegExp
}

const CASES: Case[] = [
  {
    name: 'Ticket',
    document: { kind: 'ticket', path: '.scratch/release/issues/07-pilot.md' },
    before: '# 07: Pilot\n\n## Abnahmekriterien\n\n- [ ] Pilot läuft\n\n## Comments\n',
    entry: /<!-- minimap:interaction:i1 -->/g
  },
  {
    name: 'ADR',
    document: { kind: 'adr', path: 'docs/adr/0031-pilot.md' },
    before: undefined,
    entry: /<!-- minimap:interaction:i1 -->/g
  },
  {
    name: 'Konfiguration',
    document: { kind: 'config', path: '.minimap/release.json', pointer: '/release/pilot' },
    before: '{\n  "name": "Release",\n  "release": { "channel": "beta" }\n}\n',
    entry: /"audience": "pilot"/g
  },
  {
    name: 'Entscheidungsprotokoll',
    document: { kind: 'decision_log', path: '.scratch/release/specs/entscheidungen.md' },
    before: '# Entscheidungen\n\n- **Q1** Pilot zuerst.\n',
    entry: /<!-- minimap:interaction:i1 -->/g
  }
]

async function setUp(one: Case) {
  const path = one.document.path as EntryPath
  const files = memoryFiles(one.before === undefined ? { 'docs/adr/README.md': '' } : { [path]: one.before })
  const round = await answeredRound(ENV, one.document, files, pilot, pilotAnswers)
  const text = () => {
    const bytes = files.contents().get(path)
    return bytes && decoder.decode(bytes)
  }
  return { ...round, files, path, text }
}

describe.each(CASES)('Übernahme in $name', (one) => {
  it('nennt Art, Ziel und Fassung in der Vorschau und lässt das Original ohne Bestätigung unverändert', async () => {
    const app = await setUp(one)
    expect(app.created).not.toHaveProperty('reason')
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview).toMatchObject({
      kind: one.document.kind,
      path: one.document.path,
      version: 1,
      fileVersion: one.before === undefined ? null : expect.any(String),
      adopted: false
    })
    expect(preview.diff.hunks.length).toBeGreaterThan(0)
    expect(app.text()).toBe(one.before)
  })

  it('lehnt bei konkurrierendem Stand ab, schreibt nichts und behält den Entwurf', async () => {
    const app = await setUp(one)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    const foreign = one.document.kind === 'config' ? '{ "name": "Von außen" }\n' : '# Von außen\n'
    await app.files.writeText(ENV, app.path, foreign, 'any')
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: preview.fileVersion })).toEqual({
      reason: 'conflict',
      path: '/fileVersion'
    })
    expect(app.text()).toBe(foreign)
    // Der Entwurf hängt an der gesendeten Antwort: Die neue Vorschau zeigt dieselben Zeilen gegen den neuen Stand.
    const again = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in again) throw new Error(again.reason)
    const added = (view: typeof preview) =>
      view.diff.hunks.flatMap((hunk) => hunk.lines.filter((line) => line.kind === 'added').map((line) => line.text))
    for (const line of added(preview).filter((line) => line.includes('Pilot'))) expect(added(again)).toContain(line)
    expect(again.fileVersion).not.toBe(preview.fileVersion)
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: again.fileVersion })).toEqual({
      written: true
    })
  })

  it('legt bei erneuter Zustellung keinen zweiten Eintrag an', async () => {
    const app = await setUp(one)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    const confirm = { version: 1, fileVersion: preview.fileVersion }
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: true })
    const written = app.text()
    expect(written?.match(one.entry)).toHaveLength(1)
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: false })
    const fresh = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in fresh) throw new Error(fresh.reason)
    expect(fresh).toMatchObject({ adopted: true, diff: { hunks: [] } })
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: fresh.fileVersion })).toEqual({
      written: false
    })
    expect(app.text()).toBe(written)
  })
})

describe('Übernahme in eine Konfiguration', () => {
  it('setzt nur das genannte Mitglied mit den aktiven Antworten; alles andere bleibt', async () => {
    const app = await setUp(CASES[2]!)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: preview.fileVersion })
    expect(JSON.parse(app.text()!)).toEqual({
      name: 'Release',
      release: { channel: 'beta', pilot: { audience: 'pilot', feedback: 'inbox', duration: 'two' } }
    })
  })

  it('überschreibt keine Datei, die kein JSON-Objekt ist', async () => {
    const files = memoryFiles({ '.minimap/release.json': '[1, 2]\n' })
    const document = { kind: 'config', path: '.minimap/release.json', pointer: '/release' }
    const app = await answeredRound(ENV, document, files, pilot, pilotAnswers)
    expect(await app.adoption.preview(app.interaction(), 1)).toEqual({
      reason: 'unsupported',
      path: '/document/path'
    })
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toMatchObject({
      reason: 'unsupported'
    })
    expect(decoder.decode(files.contents().get('.minimap/release.json'))).toBe('[1, 2]\n')
  })
})

describe('Gesperrte und unpassende Ziele', () => {
  it.each([
    { kind: 'config', path: '.mcp.json', pointer: '/mcpServers' },
    { kind: 'config', path: '.claude/settings.json', pointer: '/hooks' },
    { kind: 'spec', path: '.claude/agents/x.md' },
    { kind: 'config', path: '.claude./settings.json', pointer: '/hooks' },
    { kind: 'spec', path: 'CLAUDE.md' },
    { kind: 'decision_log', path: 'sub/AGENTS.md' },
    { kind: 'decision_log', path: 'docs/.git/log.md' },
    { kind: 'ticket', path: 'docs/notes.md' },
    { kind: 'adr', path: 'docs/0001-x.md' },
    { kind: 'config', path: 'docs/settings.yaml', pointer: '/a' },
    { kind: 'config', path: 'docs/settings.json' }
  ])('nimmt die Runde mit $path ($kind) nicht an', async (document) => {
    const files = memoryFiles({})
    const app = await answeredRound(ENV, document, files, [], [])
    expect(app.created).toMatchObject({
      reason: 'invalid_input',
      path: expect.stringMatching(/^\/content\/document\//)
    })
    expect(files.contents().size).toBe(0)
  })
})

// Ticket 19, 38: Statt des Dokuments aus dem Inhalt wählt der Nutzer ein verknüpftes Ticket als Ziel.
describe('Übernahme in ein verknüpftes Ticket', () => {
  const SPEC = 'docs/spec.md'
  const TICKET = '.scratch/release/issues/07-pilot.md'

  async function linkedRound() {
    const files = memoryFiles({ [SPEC]: '# Spezifikation\n', [TICKET]: '# 07: Pilot\n\n## Comments\n' })
    const round = await answeredRound(ENV, { path: SPEC }, files, pilot, pilotAnswers)
    const text = (path: string) => decoder.decode(files.contents().get(path))
    return { ...round, text }
  }

  it('schreibt nach Vorschau in das Ticket und lässt die Spezifikation, wie sie ist', async () => {
    const app = await linkedRound()
    const target = { kind: 'ticket' as const, path: TICKET }
    const preview = await app.adoption.preview(app.interaction(), 1, target)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview).toMatchObject({ kind: 'ticket', path: TICKET, version: 1, adopted: false })
    const confirm = { version: 1, fileVersion: preview.fileVersion, target }
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: true })
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: false })
    expect(app.text(TICKET).match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(app.text(SPEC)).toBe('# Spezifikation\n')
  })

  it('nimmt weder ein Feature noch einen Pfad, der kein Ticket ist', async () => {
    const app = await linkedRound()
    expect(await app.adoption.preview(app.interaction(), 1, { kind: 'feature', feature: 'release' })).toEqual({
      reason: 'unsupported',
      path: '/target'
    })
    const fake = { kind: 'ticket' as const, path: '.claude/issues/01-x.md' }
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null, target: fake })).toEqual({
      reason: 'unsupported',
      path: '/target'
    })
  })
})

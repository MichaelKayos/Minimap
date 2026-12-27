/**
 * Der Kern der Einrichtung im Projekt (mcp-server/08, ADR 0028) gegen den Fake des Ports der Umgebungsdateien: Zustand
 * und Diffs je Datei, Schreiben nur nach Bestätigung und nur gegen den Stand des gezeigten Diffs. Gründe als
 * geschlossene Menge: `entry-modified`, `file-changed`, `file-invalid`, `write-failed`.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, childEntry, ROOT_ENTRY } from '@src/shared/brands'
import { PROJECT_AGENT_FILES, type ProjectFileStatus, type ProjectSetupCommand } from '@src/shared/mcp/project-setup'
import { createProjectSetup } from '@src/main/mcp-endpoint/project/setup'
import { mcpJsonEntry } from '@src/main/mcp-endpoint/project/mcp-json'
import { memoryFiles } from '@tests/fakes/memory-files'

const ROOT = absolutePath('/projekt')
const ENTRY = childEntry(ROOT_ENTRY, '.mcp.json')
const TEAM = '{\n  "mcpServers": {\n    "github": { "url": "https://x" }\n  }\n}\n'
const MODIFIED = '{\n  "mcpServers": {\n    "minimap-inbox": { "url": "alt" }\n  }\n}\n'

function setup(entries: Record<string, string>, readOnly: string[] = []) {
  const files = memoryFiles(entries, readOnly)
  const project = createProjectSetup({ files, context: () => ({ port: 47615 }) })
  const text = (): string | undefined => {
    const bytes = files.contents().get('.mcp.json')
    return bytes && new TextDecoder().decode(bytes)
  }
  return { files, project, text }
}

async function statusOf(project: ReturnType<typeof setup>['project']) {
  const [file] = await project.status(ROOT)
  if (file?.state !== 'ready') throw new Error('Datei sollte lesbar sein')
  return file
}

/** Der Stand von `.codex/config.toml`, solange sie fehlt. */
async function missingVersion(project: ReturnType<typeof setup>['project']): Promise<string> {
  const codex = (await project.status(ROOT)).find((file) => file.file === '.codex/config.toml')
  if (codex?.state !== 'ready' || codex.exists) throw new Error('Datei sollte fehlen')
  return codex.version
}

const command = (
  file: Extract<ProjectFileStatus, { state: 'ready' }>,
  action: ProjectSetupCommand['action'],
  replace = false
): ProjectSetupCommand => ({ file: '.mcp.json', action, version: file.version, replace })

describe('Zustand der Einrichtung', () => {
  it('ohne Datei: nicht eingerichtet, Einrichten legt an (jede Zeile neu), nichts zu entfernen', async () => {
    const { project } = setup({})
    const file = await statusOf(project)
    expect(file).toMatchObject({ exists: false, entries: { extensions: 'missing', inbox: 'missing' } })
    expect(file.remove).toBeNull()
    expect(file.setUp?.hunks[0]?.lines.every((line) => line.kind === 'added')).toBe(true)
  })

  it('mit fremden Servern: der Diff zeigt nur die neuen Zeilen als hinzugefügt', async () => {
    const { project } = setup({ '.mcp.json': TEAM })
    const file = await statusOf(project)
    const lines = file.setUp!.hunks[0]!.lines
    expect(lines.filter((line) => line.kind === 'removed').map((line) => line.text)).toEqual([
      '    "github": { "url": "https://x" }'
    ])
    expect(lines.find((line) => line.kind === 'added')?.text).toBe('    "github": { "url": "https://x" },')
    expect(lines.some((line) => line.text.includes('"minimap-inbox"'))).toBe(true)
  })

  it('eingerichtet: kein Diff zum Einrichten, einer zum Entfernen', async () => {
    const { project, text } = setup({})
    await project.apply(ROOT, command(await statusOf(project), 'set-up'))
    const file = await statusOf(project)
    expect(file.entries).toEqual({ extensions: 'configured', inbox: 'configured' })
    expect(file.setUp).toBeNull()
    expect(file.remove).not.toBeNull()
    expect(text()).toContain('"minimap-extensions"')
  })

  it('abweichend: der Diff zeigt den vorhandenen und den erzeugten Eintrag', async () => {
    const { project } = setup({ '.mcp.json': MODIFIED })
    const file = await statusOf(project)
    expect(file.entries).toEqual({ extensions: 'missing', inbox: 'modified' })
    const lines = file.setUp!.hunks[0]!.lines
    const removed = lines.findIndex((line) => line.kind === 'removed')
    const added = lines.findIndex((line) => line.kind === 'added')
    expect(lines[removed]?.text).toBe('    "minimap-inbox": { "url": "alt" }')
    // Die alte Zeile steht über der neuen.
    expect(removed).toBeLessThan(added)
  })

  it('kaputtes JSON oder keine Textdatei: ungültig, ohne Diff', async () => {
    expect(await setup({ '.mcp.json': '{ kaputt' }).project.status(ROOT)).toContainEqual({
      file: '.mcp.json',
      state: 'invalid'
    })
    expect(await setup({ '.mcp.json/innen': 'x' }).project.status(ROOT)).toContainEqual({
      file: '.mcp.json',
      state: 'invalid'
    })
  })

  it('je Projektdatei ein Stand, in der Reihenfolge der Anzeige; eine ungültige hält die anderen nicht auf', async () => {
    const status = await setup({ '.codex/config.toml': 'model = ' }).project.status(ROOT)
    expect(status.map(({ file, state }) => `${file} ${state}`)).toEqual(
      PROJECT_AGENT_FILES.map((file) => (file === '.codex/config.toml' ? `${file} invalid` : `${file} ready`))
    )
  })
})

describe('Schreiben nach Bestätigung', () => {
  it('Einrichten schreibt beide Einträge; fremde bleiben Byte für Byte', async () => {
    const { project, text } = setup({ '.mcp.json': TEAM })
    expect(await project.apply(ROOT, command(await statusOf(project), 'set-up'))).toEqual({ ok: true })
    const written = text()!
    expect(written.startsWith('{\n  "mcpServers": {\n    "github": { "url": "https://x" },\n')).toBe(true)
    expect(JSON.parse(written).mcpServers['minimap-inbox']).toEqual(mcpJsonEntry('inbox'))
  })

  it('Einrichten legt eine fehlende Datei an', async () => {
    const { project, text } = setup({})
    expect(await project.apply(ROOT, command(await statusOf(project), 'set-up'))).toEqual({ ok: true })
    expect(Object.keys(JSON.parse(text()!).mcpServers)).toEqual(['minimap-extensions', 'minimap-inbox'])
  })

  it('abweichend ohne Bestätigung des Ersetzens: entry-modified, der geänderte Eintrag bleibt', async () => {
    const { project, text } = setup({ '.mcp.json': MODIFIED })
    const file = await statusOf(project)
    expect(await project.apply(ROOT, command(file, 'set-up'))).toEqual({ reason: 'entry-modified' })
    expect(text()).toBe(MODIFIED)
    expect(await project.apply(ROOT, command(file, 'set-up', true))).toEqual({ ok: true })
    expect(JSON.parse(text()!).mcpServers['minimap-inbox']).toEqual(mcpJsonEntry('inbox'))
  })

  it('geändert zwischen Diff und Bestätigung: file-changed, nichts geschrieben; der neue Stand hat einen neuen Diff', async () => {
    const { project, files, text } = setup({ '.mcp.json': TEAM })
    const seen = await statusOf(project)
    const changed = TEAM.replace('https://x', 'https://y')
    await files.writeText(ROOT, ENTRY, changed, 'any')
    expect(await project.apply(ROOT, command(seen, 'set-up'))).toEqual({ reason: 'file-changed' })
    expect(text()).toBe(changed)
    const fresh = await statusOf(project)
    expect(fresh.version).not.toBe(seen.version)
    expect(fresh.setUp?.hunks[0]?.lines.some((line) => line.text.includes('https://y'))).toBe(true)
  })

  it('angelegt zwischen Diff und Bestätigung: file-changed', async () => {
    const { project, files, text } = setup({})
    const seen = await statusOf(project)
    await files.writeText(ROOT, ENTRY, TEAM, 'any')
    expect(await project.apply(ROOT, command(seen, 'set-up'))).toEqual({ reason: 'file-changed' })
    expect(text()).toBe(TEAM)
  })

  it('kaputtes JSON: file-invalid, nichts geschrieben', async () => {
    const { project, files, text } = setup({ '.mcp.json': TEAM })
    const seen = await statusOf(project)
    await files.writeText(ROOT, ENTRY, '{ kaputt', 'any')
    // Der Stand der kaputten Datei, wie die Einrichtung ihn rechnet (Port und Inhalt).
    const broken = { ...command(seen, 'set-up'), version: files.hash.sha256OfText(JSON.stringify([47615, '{ kaputt'])) }
    expect(await project.apply(ROOT, broken)).toEqual({ reason: 'file-invalid' })
    expect(text()).toBe('{ kaputt')
  })

  it('schreibgeschützt: write-failed, die Datei bleibt', async () => {
    const { project, text } = setup({ '.mcp.json': TEAM }, ['.mcp.json'])
    expect(await project.apply(ROOT, command(await statusOf(project), 'set-up'))).toEqual({ reason: 'write-failed' })
    expect(text()).toBe(TEAM)
  })

  it('Entfernen löscht nur die eigenen Einträge; leeres mcpServers bleibt, die Datei bleibt', async () => {
    const { project, text } = setup({})
    await project.apply(ROOT, command(await statusOf(project), 'set-up'))
    expect(await project.apply(ROOT, command(await statusOf(project), 'remove'))).toEqual({ ok: true })
    expect(text()).toBe('{\n  "mcpServers": {}\n}\n')
    expect((await statusOf(project)).entries).toEqual({ extensions: 'missing', inbox: 'missing' })
  })

  it('Entfernen ohne Datei ändert nichts und legt nichts an', async () => {
    const { project, text } = setup({})
    expect(await project.apply(ROOT, command(await statusOf(project), 'remove'))).toEqual({ ok: true })
    expect(text()).toBeUndefined()
  })

  it('der Zustand allein schreibt nie', async () => {
    const { project, text } = setup({ '.mcp.json': TEAM })
    await project.status(ROOT)
    await project.status(ROOT)
    expect(text()).toBe(TEAM)
  })
})

describe('Port zwischen Diff und Schreiben (mcp-server/10)', () => {
  it('ein anderer Port beim Schreiben als beim Diff ist file-changed; geschrieben wird nichts', async () => {
    const files = memoryFiles({})
    const context = { port: 47615 }
    const project = createProjectSetup({ files, context: () => context })
    const codex = (await project.status(ROOT)).find((file) => file.file === '.codex/config.toml')
    if (codex?.state !== 'ready') throw new Error('Datei sollte lesbar sein')
    context.port = 50000
    const result = await project.apply(ROOT, {
      file: codex.file,
      action: 'set-up',
      version: codex.version,
      replace: false
    })
    expect(result).toEqual({ reason: 'file-changed' })
    expect(files.contents().has('.codex/config.toml')).toBe(false)
    const fresh = (await project.status(ROOT)).find((file) => file.file === '.codex/config.toml')
    expect(fresh).toMatchObject({ state: 'ready' })
    expect(fresh?.state === 'ready' && fresh.version).not.toBe(codex.version)
  })
})

describe('Dateien in einem Ordner des Agenten', () => {
  it('ist der Stand nicht mehr der des Diffs, legt Einrichten auch den Ordner nicht an', async () => {
    const files = memoryFiles({})
    const makeFolder = vi.fn(async () => 'created' as const)
    const project = createProjectSetup({ files: { ...files, makeFolder }, context: () => ({ port: 47615 }) })
    const result = await project.apply(ROOT, {
      file: '.codex/config.toml',
      action: 'set-up',
      version: 'ein anderer Stand',
      replace: false
    })
    expect(result).toEqual({ reason: 'file-changed' })
    expect(makeFolder).not.toHaveBeenCalled()
  })

  it('Einrichten legt vor einer neuen Datei ihren Ordner an (.codex/), danach die Datei', async () => {
    // Der Fake kennt keine leeren Ordner: Eine andere Datei hält `.codex/` da, `makeFolder` antwortet wie angelegt.
    const files = memoryFiles({ '.codex/andere.toml': '' })
    const makeFolder = vi.fn(async () => 'created' as const)
    const project = createProjectSetup({ files: { ...files, makeFolder }, context: () => ({ port: 47615 }) })
    const codex = (await project.status(ROOT)).find((file) => file.file === '.codex/config.toml')
    if (codex?.state !== 'ready') throw new Error('Datei sollte lesbar sein')
    expect(codex).toMatchObject({ exists: false })
    const result = await project.apply(ROOT, {
      file: '.codex/config.toml',
      action: 'set-up',
      version: codex.version,
      replace: false
    })
    expect(result).toEqual({ ok: true })
    expect(makeFolder).toHaveBeenCalledWith(ROOT, '.codex', { parents: true })
    expect(new TextDecoder().decode(files.contents().get('.codex/config.toml'))).toContain(
      '[mcp_servers.minimap-inbox]\nurl = "http://127.0.0.1:47615/mcp/inbox"\n'
    )
  })

  it('lässt sich der Ordner nicht anlegen: write-failed, keine Datei', async () => {
    const files = memoryFiles({})
    const makeFolder = vi.fn(async () => ({ reason: 'read-only' as const }))
    const project = createProjectSetup({ files: { ...files, makeFolder }, context: () => ({ port: 47615 }) })
    const result = await project.apply(ROOT, {
      file: '.codex/config.toml',
      action: 'set-up',
      version: await missingVersion(project),
      replace: false
    })
    expect(result).toEqual({ reason: 'write-failed' })
    expect(files.contents().has('.codex/config.toml')).toBe(false)
  })

  it('fehlt der Ordner trotzdem, meldet Einrichten kein ok, sondern einen Grund', async () => {
    const files = memoryFiles({})
    const project = createProjectSetup({
      files: {
        ...files,
        makeFolder: async () => 'created' as const,
        removeEmptyFolder: async () => 'removed' as const
      },
      context: () => ({ port: 47615 })
    })
    const result = await project.apply(ROOT, {
      file: '.codex/config.toml',
      action: 'set-up',
      version: await missingVersion(project),
      replace: false
    })
    expect(result).toEqual({ reason: 'file-changed' })
  })

  /**
   * Ein Fake mit Ordnern (mcp-server/13): `makeFolder` legt an oder meldet einen vorhandenen, das Schreiben scheitert
   * (`read-only`), `removeEmptyFolder` löscht nur einen leeren Ordner; `full` legt eine Datei hinein.
   */
  function failingWrite(
    folder: string,
    { existing = false, full = false, cleanup = 'works' as 'works' | 'fails' } = {}
  ) {
    const files = memoryFiles({})
    const folders = new Set(existing ? [folder] : [])
    const makeFolder = vi.fn(async (_root: unknown, entry: string) => {
      if (folders.has(entry)) return 'exists' as const
      folders.add(entry)
      return 'created' as const
    })
    const update = vi.fn(async () => ({ reason: 'read-only' as const }))
    const removeEmptyFolder = vi.fn(async (_root: unknown, entry: string) => {
      if (cleanup === 'fails') return { reason: 'denied' as const }
      if (full) return { reason: 'exists' as const }
      folders.delete(entry)
      return 'removed' as const
    })
    const project = createProjectSetup({
      files: { ...files, makeFolder, update, removeEmptyFolder },
      context: () => ({ port: 47615 })
    })
    return { project, folders, removeEmptyFolder }
  }

  async function setUpMissing(project: ReturnType<typeof setup>['project'], file: ProjectFileStatus['file']) {
    const status = (await project.status(ROOT)).find((one) => one.file === file)
    if (status?.state !== 'ready' || status.exists) throw new Error('Datei sollte fehlen')
    return project.apply(ROOT, { file, action: 'set-up', version: status.version, replace: false })
  }

  it.for([
    ['.codex', '.codex/config.toml'],
    ['.gemini', '.gemini/settings.json']
  ] as const)(
    'scheitert das Schreiben nach dem Anlegen von %s/, ist der Ordner wieder weg; der Grund bleibt',
    async ([folder, file]) => {
      const { project, folders, removeEmptyFolder } = failingWrite(folder)
      expect(await setUpMissing(project, file)).toEqual({ reason: 'write-failed' })
      expect(removeEmptyFolder).toHaveBeenCalledWith(ROOT, folder)
      expect(folders.has(folder)).toBe(false)
    }
  )

  it.for(['.codex', '.gemini'] as const)(
    'ein schon vorhandener leerer Ordner %s/ bleibt, auch wenn das Schreiben scheitert',
    async (folder) => {
      const file = folder === '.codex' ? '.codex/config.toml' : '.gemini/settings.json'
      const { project, folders, removeEmptyFolder } = failingWrite(folder, { existing: true })
      expect(await setUpMissing(project, file)).toEqual({ reason: 'write-failed' })
      expect(removeEmptyFolder).not.toHaveBeenCalled()
      expect(folders.has(folder)).toBe(true)
    }
  )

  it('liegt nach dem Fehlschlag etwas im Ordner, bleibt er; gelöscht wird nie rekursiv', async () => {
    // `remove` (auch rekursiv) steht der Einrichtung gar nicht zur Verfügung (`ProjectSetupSources.files`); dass
    // `removeEmptyFolder` keinen vollen Ordner löscht, prüft der Test des Adapters (`text-files.platform.test.ts`).
    const { project, folders, removeEmptyFolder } = failingWrite('.codex', { full: true })
    expect(await setUpMissing(project, '.codex/config.toml')).toEqual({ reason: 'write-failed' })
    expect(removeEmptyFolder).toHaveBeenCalledWith(ROOT, '.codex')
    expect(folders.has('.codex')).toBe(true)
  })

  it('scheitert das Aufräumen selbst, bleibt der erste Grund das Ergebnis', async () => {
    const { project, folders } = failingWrite('.gemini', { cleanup: 'fails' })
    expect(await setUpMissing(project, '.gemini/settings.json')).toEqual({ reason: 'write-failed' })
    expect(folders.has('.gemini')).toBe(true)
  })

  it('eine vorhandene Datei braucht keinen neuen Ordner', async () => {
    const files = memoryFiles({ '.codex/config.toml': 'model = "x"\n' })
    const makeFolder = vi.fn(async () => 'exists' as const)
    const project = createProjectSetup({ files: { ...files, makeFolder }, context: () => ({ port: 47615 }) })
    const codex = (await project.status(ROOT)).find((file) => file.file === '.codex/config.toml')
    if (codex?.state !== 'ready') throw new Error('Datei sollte lesbar sein')
    const result = await project.apply(ROOT, {
      file: codex.file,
      action: 'set-up',
      version: codex.version,
      replace: false
    })
    expect(result).toEqual({ ok: true })
    expect(makeFolder).not.toHaveBeenCalled()
  })
})

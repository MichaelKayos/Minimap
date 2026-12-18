import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { defaultFor, mergeTemplates, serializeTemplate, type TemplateContent } from '@src/shared/workflow/templates'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { chokidarFileWatcher } from '@src/main/adapters/chokidar/file-watcher'
import {
  deleteTemplate,
  planBuiltinTemplates,
  readTemplateLists,
  readTemplates,
  repoTemplatesFolder,
  seedBuiltinTemplates,
  watchTemplateFolder,
  writeTemplate,
  type LocalTemplates,
  type TemplateFolderWatch
} from '@src/main/workflow/templates'

/** Das Protokoll, das die Route sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

let temp: string
let environment: AbsolutePath
let localFolder: string
/** Derselbe Ordner für den Datei-Port: der Benutzerdatenordner als Wurzel, `templates` als Eintrag. */
let local: LocalTemplates

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-templates-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))

let counter = 0
beforeEach(async () => {
  counter++
  environment = absolutePath(join(temp, `env-${counter}`))
  localFolder = join(temp, `user-${counter}`, 'templates')
  local = { origin: 'local', root: absolutePath(join(temp, `user-${counter}`)), entry: entryPath('templates') }
  await mkdir(environment, { recursive: true })
  // Den Benutzerdatenordner gibt es immer; die Vorlagen darin liest und schreibt der Datei-Port (architecture/52).
  await mkdir(join(temp, `user-${counter}`), { recursive: true })
})

const content = (name: string, extra: Partial<TemplateContent> = {}): TemplateContent => ({
  name,
  description: `Beschreibung ${name}`,
  entries: ['ticket'],
  defaults: [],
  prompt: `Prompt ${name} {{file}}`,
  ...extra
})

async function putRepo(file: string, text: string): Promise<void> {
  await mkdir(repoTemplatesFolder(environment), { recursive: true })
  await writeFile(join(repoTemplatesFolder(environment), file), text)
}

async function putLocal(file: string, text: string): Promise<void> {
  await mkdir(localFolder, { recursive: true })
  await writeFile(join(localFolder, file), text)
}

describe('Vorlagen lesen', () => {
  it('liest beide Ordner, jede Vorlage mit ihrer Herkunft und dem Kennzeichen ihres Stands', async () => {
    const repoText = serializeTemplate(
      content('Review', { entries: ['ticket'], defaults: ['ticket'], target: 'verify' })
    )
    await putRepo('review.md', repoText)
    await putLocal('eigene.md', serializeTemplate(content('Eigene', { entries: ['new-bug'] })))
    const lists = await readTemplateLists(environmentFiles, environment, local)
    expect(lists.repo).toEqual([
      {
        id: 'review',
        origin: 'repo',
        name: 'Review',
        description: 'Beschreibung Review',
        entries: ['ticket'],
        defaults: ['ticket'],
        target: 'verify',
        prompt: 'Prompt Review {{file}}',
        hash: sha256OfText(repoText)
      }
    ])
    expect(lists.local.map(({ id, origin }) => ({ id, origin }))).toEqual([{ id: 'eigene', origin: 'local' }])
    expect(lists.invalid).toEqual([])
  })

  it('ohne Ordner gibt es keine Vorlagen', async () => {
    expect(await readTemplateLists(environmentFiles, environment, local)).toEqual({
      repo: [],
      local: [],
      invalid: []
    })
  })

  it('überspringt ungültige Dateien und behält die übrigen', async () => {
    await putRepo('gut.md', serializeTemplate(content('Gut')))
    await putRepo('ohne-frontmatter.md', 'Nur Text')
    await putRepo('Gross.md', serializeTemplate(content('Groß')))
    await putRepo('notiz.txt', 'keine Vorlage')
    await writeFile(join(repoTemplatesFolder(environment), 'binaer.md'), Buffer.from([0x2d, 0, 0xff]))
    await mkdir(join(repoTemplatesFolder(environment), 'ordner.md'))
    const lists = await readTemplateLists(environmentFiles, environment, local)
    expect(lists.repo.map(({ id }) => id)).toEqual(['gut'])
    expect(lists.invalid).toEqual([
      { origin: 'repo', file: 'Gross.md' },
      { origin: 'repo', file: 'binaer.md' },
      { origin: 'repo', file: 'ohne-frontmatter.md' }
    ])
  })

  it('bei gleicher ID gilt nach dem Zusammenführen die lokale', async () => {
    await putRepo('umsetzen.md', serializeTemplate(content('Umsetzen (Repo)')))
    await putLocal('umsetzen.md', serializeTemplate(content('Umsetzen (lokal)')))
    const lists = await readTemplateLists(environmentFiles, environment, local)
    expect(mergeTemplates(lists.repo, lists.local).map(({ name, origin }) => ({ name, origin }))).toEqual([
      { name: 'Umsetzen (lokal)', origin: 'local' }
    ])
  })

  it('liest keinen Vorlagen-Ordner, der über einen Verweis aus dem Ordner führt', async () => {
    const outside = join(temp, `draussen-${counter}`)
    await mkdir(outside, { recursive: true })
    await writeFile(join(outside, 'fremd.md'), serializeTemplate(content('Fremd')))
    await mkdir(join(environment, '.minimap'), { recursive: true })
    try {
      await symlink(outside, repoTemplatesFolder(environment), 'junction')
    } catch {
      return // Ohne Recht für Verweise nicht prüfbar.
    }
    expect((await readTemplates(environmentFiles, { origin: 'repo', environmentPath: environment })).templates).toEqual(
      []
    )
    expect(
      await writeTemplate(environmentFiles, { origin: 'repo', environmentPath: environment }, 'neu', content('Neu'))
    ).toEqual({ kind: 'refused' })
    expect(await readdir(outside)).toEqual(['fremd.md'])
  })

  // Ein Verweis, der erst nach der ersten Prüfung entsteht: Die zweite, kurz vor dem Schreiben, hält ihn auf (architecture/37).
  it('prüft den Ort vor dem Schreiben und Löschen noch einmal', async () => {
    const outside = join(temp, `spaeter-${counter}`)
    await mkdir(outside, { recursive: true })
    await writeFile(join(outside, 'weg.md'), serializeTemplate(content('Weg')))
    await mkdir(join(environment, '.minimap'), { recursive: true })
    try {
      await symlink(outside, repoTemplatesFolder(environment), 'junction')
    } catch {
      return // Ohne Recht für Verweise nicht prüfbar.
    }
    // Die erste Prüfung je Aufruf sah noch keinen Verweis. Beim Schreiben prüft
    // danach der Port selbst, beim Löschen die zweite Prüfung (architecture/52).
    const real = environmentFiles.checkReference.bind(environmentFiles)
    let calls = 0
    const check = vi
      .spyOn(environmentFiles, 'checkReference')
      .mockImplementation(async (at, path) => (++calls <= 2 ? entryPath(path) : real(at, path)))
    try {
      const store = { origin: 'repo', environmentPath: environment } as const
      expect(await writeTemplate(environmentFiles, store, 'neu', content('Neu'))).toEqual({ kind: 'refused' })
      expect(await deleteTemplate(environmentFiles, store, 'weg')).toEqual({ kind: 'refused' })
      expect((await readdir(outside)).sort()).toEqual(['weg.md'])
      expect(calls).toBe(3)
    } finally {
      check.mockRestore()
    }
  })
})

describe('Vorlagen schreiben', () => {
  it('legt Ordner und Datei im Repository an und liest sie gleich zurück', async () => {
    const store = { origin: 'repo' as const, environmentPath: environment }
    const result = await writeTemplate(environmentFiles, store, 'grilling', content('Grilling', { target: '' }), null)
    expect(result).toMatchObject({
      kind: 'saved',
      template: { id: 'grilling', origin: 'repo', name: 'Grilling', target: '' }
    })
    const text = await readFile(join(environment, '.minimap', 'templates', 'grilling.md'), 'utf8')
    expect(text).toBe(serializeTemplate(content('Grilling', { target: '' })))
    expect(result.kind === 'saved' && result.template.hash).toBe(sha256OfText(text))
    expect((await readTemplates(environmentFiles, store)).templates).toEqual([
      result.kind === 'saved' && result.template
    ])
  })

  it('legt lokal an, auch wenn es den Ordner noch nicht gibt', async () => {
    const store = local
    expect((await writeTemplate(environmentFiles, store, 'eigene', content('Eigene'))).kind).toBe('saved')
    expect((await readTemplates(environmentFiles, store)).templates.map(({ id, origin }) => `${id}:${origin}`)).toEqual(
      ['eigene:local']
    )
  })

  it('Anlegen überschreibt nie eine vorhandene Datei', async () => {
    await putRepo('review.md', 'von Hand')
    const result = await writeTemplate(
      environmentFiles,
      { origin: 'repo', environmentPath: environment },
      'review',
      content('Review'),
      null
    )
    expect(result).toEqual({ kind: 'exists' })
    expect(await readFile(join(repoTemplatesFolder(environment), 'review.md'), 'utf8')).toBe('von Hand')
  })

  it('schreibt über einen gelesenen Stand nur, wenn sich die Datei nicht geändert hat', async () => {
    const store = local
    const first = await writeTemplate(environmentFiles, store, 'a', content('A'), null)
    const hash = first.kind === 'saved' ? first.template.hash : undefined
    const second = await writeTemplate(environmentFiles, store, 'a', content('A2'), hash)
    expect(second).toMatchObject({ kind: 'saved', template: { name: 'A2' } })
    // Der alte Stand gilt nicht mehr.
    expect(await writeTemplate(environmentFiles, store, 'a', content('A3'), hash)).toEqual({ kind: 'changed' })
    expect(await readFile(join(localFolder, 'a.md'), 'utf8')).toContain('A2')
    // Verschwunden zählt auch als geändert.
    expect(await writeTemplate(environmentFiles, store, 'fehlt', content('X'), 'abc')).toEqual({ kind: 'changed' })
    // Ohne Stand wird ersetzt.
    expect((await writeTemplate(environmentFiles, store, 'a', content('A4'))).kind).toBe('saved')
    // Keine Temp-Dateien bleiben zurück.
    expect(await readdir(localFolder)).toEqual(['a.md'])
  })

  it('weist ungültige IDs ab', async () => {
    const store = local
    for (const id of ['../draussen', 'Gross', 'con', '']) {
      expect(await writeTemplate(environmentFiles, store, id, content('X'))).toEqual({ kind: 'refused' })
      expect(await deleteTemplate(environmentFiles, store, id)).toEqual({ kind: 'refused' })
    }
  })

  it('löscht eine Vorlage, mit Stand nur, wenn er noch stimmt', async () => {
    const store = { origin: 'repo' as const, environmentPath: environment }
    const text = serializeTemplate(content('Weg'))
    await putRepo('weg.md', text)
    expect(await deleteTemplate(environmentFiles, store, 'weg', 'anderer-stand')).toEqual({ kind: 'changed' })
    expect(await deleteTemplate(environmentFiles, store, 'weg', sha256OfText(text))).toEqual({ kind: 'deleted' })
    expect(await deleteTemplate(environmentFiles, store, 'weg')).toEqual({ kind: 'missing' })
    expect((await readTemplates(environmentFiles, store)).templates).toEqual([])
  })
})

describe('deleteTemplate unter Wettlauf', () => {
  it('löscht nicht, wenn ein anderes Programm die Vorlage nach dem Lesen ändert', async () => {
    const store = { origin: 'repo' as const, environmentPath: environment }
    const text = serializeTemplate(content('Weg'))
    await putRepo('rennen.md', text)
    const path = join(repoTemplatesFolder(environment), 'rennen.md')
    // Zwischen Prüfen und Löschen schreibt jemand anders.
    const racing = {
      ...environmentFiles,
      remove: async (...args: Parameters<typeof environmentFiles.remove>) => {
        await writeFile(path, 'von außen')
        return environmentFiles.remove(...args)
      }
    }
    expect(await deleteTemplate(racing, store, 'rennen', sha256OfText(text))).toEqual({ kind: 'changed' })
    expect(await readFile(path, 'utf8')).toBe('von außen')
  })
})

describe('Vorlagen-Ordner beobachten', () => {
  const timing = { collectMs: 30 }
  const watcher = chokidarFileWatcher({ checkMs: 100 })
  let watching: TemplateFolderWatch | undefined
  afterEach(() => {
    watching?.close()
    watching = undefined
  })

  /** Wartet, bis der Wächter (nach dem Anhängen) bereit ist, und vergisst frühere Meldungen. */
  const settle = (onChange: ReturnType<typeof vi.fn>): Promise<void> =>
    new Promise((done) =>
      setTimeout(() => {
        onChange.mockClear()
        done()
      }, 400)
    )

  it('meldet neue, geänderte und gelöschte Dateien von außen', async () => {
    await mkdir(localFolder, { recursive: true })
    const onChange = vi.fn()
    watching = watchTemplateFolder(localFolder, onChange, log, watcher, timing)
    await settle(onChange)
    await writeFile(join(localFolder, 'a.md'), serializeTemplate(content('A')))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
    onChange.mockClear()
    await writeFile(join(localFolder, 'a.md'), serializeTemplate(content('A2')))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
    onChange.mockClear()
    await rm(join(localFolder, 'a.md'))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
  })

  it('folgt einem Ordner, den es erst später gibt, und danach den Dateien darin', async () => {
    const folder = repoTemplatesFolder(environment)
    const onChange = vi.fn()
    watching = watchTemplateFolder(folder, onChange, log, watcher, timing)
    await settle(onChange)
    await mkdir(folder, { recursive: true })
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
    await settle(onChange)
    await writeFile(join(folder, 'neu.md'), serializeTemplate(content('Neu')))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
  })

  it('folgt dem Ordner auch, nachdem er gelöscht und neu angelegt wurde', async () => {
    await mkdir(localFolder, { recursive: true })
    const onChange = vi.fn()
    watching = watchTemplateFolder(localFolder, onChange, log, watcher, timing)
    await settle(onChange)
    await rm(localFolder, { recursive: true })
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
    await settle(onChange)
    await mkdir(localFolder, { recursive: true })
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
    await settle(onChange)
    await writeFile(join(localFolder, 'b.md'), serializeTemplate(content('B')))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
  })

  it('folgt dem Ordner, wenn er gleich nach dem Löschen neu entsteht (etwa durch git)', async () => {
    await mkdir(localFolder, { recursive: true })
    const onChange = vi.fn()
    watching = watchTemplateFolder(localFolder, onChange, log, watcher, timing)
    await settle(onChange)
    await rm(localFolder, { recursive: true })
    await mkdir(localFolder, { recursive: true })
    await settle(onChange)
    await writeFile(join(localFolder, 'c.md'), serializeTemplate(content('C')))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 5_000 })
  })

  it('meldet nach dem Schließen nichts mehr', async () => {
    await mkdir(localFolder, { recursive: true })
    const onChange = vi.fn()
    const watch = watchTemplateFolder(localFolder, onChange, log, watcher, timing)
    await settle(onChange)
    watch.close()
    await writeFile(join(localFolder, 'a.md'), 'x')
    await new Promise((done) => setTimeout(done, 300))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('eingebauten Satz anlegen', () => {
  const builtin = builtinTemplates(
    'de',
    defaultConfig(
      {
        inbox: 'Eingang',
        clarify: 'Klären',
        ready: 'Bereit',
        build: 'Bauen',
        verify: 'Nachprüfen',
        closed: 'Geschlossen'
      },
      'P',
      'F',
      'B'
    )
  )
  const repo = (): { origin: 'repo'; environmentPath: AbsolutePath } => ({
    origin: 'repo',
    environmentPath: environment
  })

  it('plant ohne zu schreiben: nichts entsteht, auch kein Ordner', async () => {
    const plan = await planBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(plan).toEqual(builtin.map(({ id }) => ({ id, action: 'create' })))
    expect(await readdir(environment)).toEqual([])
    expect(await planBuiltinTemplates(environmentFiles, local, builtin)).toEqual(plan)
    expect(await readdir(join(localFolder, '..')).catch(() => [])).toEqual([])
  })

  it('legt alle Vorlagen an, die sich lesen lassen, und der Plan sagte es voraus', async () => {
    const plan = await planBuiltinTemplates(environmentFiles, repo(), builtin)
    const done = await seedBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(done).toEqual(plan)
    const read = (await readTemplates(environmentFiles, repo())).templates
    expect(read.map(({ id }) => id).sort()).toEqual(builtin.map(({ id }) => id).sort())
    expect(read.find(({ id }) => id === 'umsetzen')).toMatchObject({
      target: 'verify',
      entries: ['ticket', 'new-ticket']
    })
    expect(read.find(({ id }) => id === 'umsetzen')?.prompt).toBe(builtin.find(({ id }) => id === 'umsetzen')?.prompt)
  })

  it('überschreibt nichts, auch bei Wiederholung, und meldet es', async () => {
    await putRepo('review.md', 'von Hand')
    const plan = await planBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(plan.find(({ id }) => id === 'review')).toEqual({ id: 'review', action: 'skip', reason: 'exists' })
    const done = await seedBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(done).toEqual(plan)
    expect(await readFile(join(repoTemplatesFolder(environment), 'review.md'), 'utf8')).toBe('von Hand')
    const second = await seedBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(second.every(({ action, reason }) => action === 'skip' && reason === 'exists')).toBe(true)
  })

  it('lässt die Repo-Vorlage dieses Repos für auto-ticket stehen; sie bleibt dort Standard (always-on-agents/05)', async () => {
    // Die echte Datei aus .minimap/templates/: Sie trägt die ID der Vorgabe und ersetzt sie so auch nach dem Anlegen.
    const own = await readFile(join(process.cwd(), '.minimap', 'templates', 'automatisch-umsetzen.md'), 'utf8')
    await putRepo('automatisch-umsetzen.md', own)
    const done = await seedBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(done.find(({ id }) => id === 'automatisch-umsetzen')).toEqual({
      id: 'automatisch-umsetzen',
      action: 'skip',
      reason: 'exists'
    })
    expect(await readFile(join(repoTemplatesFolder(environment), 'automatisch-umsetzen.md'), 'utf8')).toBe(own)
    const read = (await readTemplates(environmentFiles, repo())).templates
    expect(defaultFor(read, 'auto-ticket', builtin)?.prompt.startsWith('/implement-ticket {{file}}')).toBe(true)
    expect(defaultFor(read, 'auto-bug-ticket', builtin)?.origin).toBe('repo')
    // Bei rotem Check die feste Zeile, die der Verlauf als Check rot erkennt (Q41).
    expect(own).toMatch(/"Comments"[^]*`\*\*Check rot:\*\*`/)
  })

  it('legt lokal an, ohne das Repository zu berühren', async () => {
    const done = await seedBuiltinTemplates(environmentFiles, local, builtin)
    expect(done.every(({ action }) => action === 'create')).toBe(true)
    expect((await readdir(localFolder)).length).toBe(builtin.length)
    expect(await readdir(environment)).toEqual([])
  })

  it('schreibt nicht durch einen Verweis aus dem Ordner hinaus', async () => {
    const outside = join(temp, `outside-${counter}`)
    await mkdir(outside, { recursive: true })
    await mkdir(join(environment, '.minimap'), { recursive: true })
    try {
      await symlink(outside, repoTemplatesFolder(environment), 'junction')
    } catch {
      return // Ohne Recht für Verweise nicht prüfbar.
    }
    const expected = builtin.map(({ id }) => ({ id, action: 'skip', reason: 'refused' }))
    expect(await planBuiltinTemplates(environmentFiles, repo(), builtin)).toEqual(expected)
    expect(await seedBuiltinTemplates(environmentFiles, repo(), builtin)).toEqual(expected)
    expect(await readdir(outside)).toEqual([])
  })

  it('lässt eine Datei, die selbst ein Verweis nach draußen ist, in Ruhe', async () => {
    const outside = join(temp, `target-${counter}.md`)
    await writeFile(outside, 'fremd')
    await mkdir(repoTemplatesFolder(environment), { recursive: true })
    try {
      await symlink(outside, join(repoTemplatesFolder(environment), 'grilling.md'), 'file')
    } catch {
      return
    }
    const done = await seedBuiltinTemplates(environmentFiles, repo(), builtin)
    expect(done.find(({ id }) => id === 'grilling')?.action).toBe('skip')
    expect(await readFile(outside, 'utf8')).toBe('fremd')
  })
})

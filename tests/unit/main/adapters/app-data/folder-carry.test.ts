// ADR 0048, Entscheidung 13: Was als Änderung zählt, steht nach „Behalten …“ unter dem neuen Pfad, über die echten Speicher.
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonFolderData } from '@src/main/adapters/app-data/folder-data'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { readMarkdownDraft, writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { APP_FILES as f } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { folderKey, pathPlatformFor } from '@src/shared/path-containment'
import { contentIn } from '@tests/fakes/app-data'

const platform = pathPlatformFor(process.platform)
let temp: string
let box: AbsolutePath
let kept: AbsolutePath
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folder-carry-')))
  box = absolutePath(join(temp, 'Sandboxes', 'sandbox-abc234'))
  kept = absolutePath(join(temp, 'Projekte', 'sandbox-abc234'))
})
afterEach(() => rm(temp, { recursive: true, force: true, maxRetries: 3 }))

const worktreesOf = (folder: string) => absolutePath(`${folder}.worktrees`)
function stores() {
  const file = (...parts: string[]) => absolutePath(join(temp, ...parts))
  const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
  const data = createAppData(file)
  const folders = jsonFolderData(data, file, log, platform)
  const own = (root: AbsolutePath) => [root, worktreesOf(root)]
  return {
    data,
    log,
    profile: jsonProfile(data, log, platform),
    unsaved: (root: AbsolutePath) => folders.unsaved(own(root)),
    plan: () => folders.plan(own(box)),
    keep: async (to = own(kept)) => (await folders.plan(own(box)))(to)
  }
}
const write = (text: string) => ({ path: 'notiz.md', expected: null, draft: { text, baseHash: 'basis' } })
const tuple = (root: string, ...rest: string[]) => JSON.stringify([root, ...rest])

describe('Behalten nimmt mit, was der Nutzer schrieb', () => {
  it('bietet den ungespeicherten Text im neuen Ordner und in seinem Worktree wieder an', async () => {
    const { data, keep, unsaved } = stores()
    const [ast, keptAst] = [box, kept].map((root) => absolutePath(join(worktreesOf(root), 'ast')))
    writeMarkdownDraft(data, box, write('Gedanke'))
    writeMarkdownDraft(data, ast!, write('Im Ast'))
    writeMarkdownDraft(data, absolutePath(`${box}5`), write('Nachbar'))
    const before = readMarkdownDraft(data, box, 'notiz.md')
    expect(await keep()).toEqual({ failed: [] })
    expect(readMarkdownDraft(data, kept, 'notiz.md')).toEqual(before)
    expect(readMarkdownDraft(data, kept, 'notiz.md')).toMatchObject({ draft: { text: 'Gedanke', baseHash: 'basis' } })
    expect(readMarkdownDraft(data, keptAst!, 'notiz.md')).toMatchObject({ draft: { text: 'Im Ast' } })
    expect(readMarkdownDraft(data, absolutePath(`${box}5`), 'notiz.md')).toMatchObject({ draft: { text: 'Nachbar' } })
    expect(await unsaved(box)).toBe(0)
  })

  it('nimmt Einträge unter Pfad, Liste im Schlüssel und Feld mit und lässt den Rest fallen', async () => {
    const { data, keep, profile } = stores()
    const comment = { tabs: [], draft: { text: 'Rand' } }
    data.setKey(f.browserTabs, box, comment)
    data.setKey(f.inboxDrafts, tuple(box, 'neu'), { body: 'Hallo', to: [] })
    data.setKey(f.inboxDrafts, tuple(box, 'leer'), { body: ' ', to: [] })
    data.setKey(f.reviewNotes, tuple(box, 't.md'), { notes: [{ text: 'a' }], journal: [] })
    data.setKey(f.interviews, 'folders', [
      { path: box, state: { interviews: [{ unsent: box }] } },
      { path: temp, state: {} }
    ])
    data.setKey(f.interactionTemplates, 'projects', { [box]: [{ id: 'a' }] })
    data.setKey(f.layouts, box, { a: 1 })
    data.setKey(f.assignments, tuple(box, 't.md'), { a: 1 })
    expect(await keep()).toEqual({ failed: [] })
    expect(contentIn(data, f.browserTabs)).toEqual({ [kept]: comment })
    expect(contentIn(data, f.inboxDrafts)).toEqual({ [tuple(kept, 'neu')]: { body: 'Hallo', to: [] } })
    expect(profile.inbox.hasDraft(kept, 'neu')).toBe(true)
    expect(contentIn(data, f.reviewNotes)).toEqual({ [tuple(kept, 't.md')]: { notes: [{ text: 'a' }], journal: [] } })
    // Was der Nutzer schrieb, bleibt Wort für Wort, auch wenn es ein Pfad ist.
    expect(contentIn(data, f.interviews)).toEqual({
      folders: [
        { path: kept, state: { interviews: [{ unsent: box }] } },
        { path: temp, state: {} }
      ]
    })
    expect(contentIn(data, f.interactionTemplates)).toEqual({ projects: { [kept]: [{ id: 'a' }] } })
    expect(contentIn(data, f.layouts)).toEqual({})
    expect(contentIn(data, f.assignments)).toEqual({})
  })

  it('nimmt Daten und Einstellungen jeder Erweiterung mit, auch leere und solche, die nicht zählen', async () => {
    const { data, keep } = stores()
    const entries = (root: string) => ({
      [root]: { text: box },
      [join(worktreesOf(root), 'ast')]: '',
      [`${box}5`]: 'Nachbar'
    })
    const names = [
      'extension-data/notizen/data.json',
      'extension-data/notizen/settings.json',
      'extension-data/pull-requests/data.json'
    ] as const
    const wrapped = (root: string) => ({ data: entries(root), settings: entries(root) })
    for (const name of names) data.update(name, () => wrapped(box))
    data.update('extension-data/alt/data.json', () => entries(box))
    expect(await keep()).toEqual({ failed: [] })
    for (const name of names) expect(contentIn(data, name)).toEqual(wrapped(kept))
    expect(contentIn(data, 'extension-data/alt/data.json')).toEqual(entries(kept))
  })

  it('schreibt den neuen Ordner auch in die begonnene Antwort', async () => {
    const { data, keep } = stores()
    const question = (environmentId: string, workdir: string) => {
      const view = { branches: { active: { a: { answers: { a: 'Text' } } }, inactive: {} } }
      const interaction = { state: 'published', owner: { environmentId, workdir } }
      return { interactions: { frage: { revisions: [{ interaction, view, savedAt: 1 }], outbox: [] } } }
    }
    data.setKey(f.interactions, 'environments', { [box]: question(box, join(worktreesOf(box), 'ast')) })
    expect(await keep()).toEqual({ failed: [] })
    const environments = { [kept]: question(kept, join(worktreesOf(kept), 'ast')) }
    expect(contentIn(data, f.interactions)).toEqual({ environments })
  })

  it('ersetzt nichts am neuen Ort: Der alte Eintrag bleibt und steht im Protokoll', async () => {
    const { data, keep, log } = stores()
    writeMarkdownDraft(data, box, write('Alt'))
    writeMarkdownDraft(data, kept, write('Neu'))
    const draft = (path: string, name: string) => ({ path, draft: { name } })
    data.setKey(f.personaDrafts, 'entries', [draft(box, 'Alt'), draft(kept, 'Neu')])
    const before = [f.markdownDrafts, f.personaDrafts].map((name) => contentIn(data, name))
    expect(await keep()).toEqual({ failed: [f.markdownDrafts, f.personaDrafts] })
    expect([f.markdownDrafts, f.personaDrafts].map((name) => contentIn(data, name))).toEqual(before)
    expect(log.error).toHaveBeenCalledTimes(2)
  })

  it('lässt geplante Aufträge und eine unlesbare Datei unter dem alten Pfad stehen', async () => {
    const { data, keep } = stores()
    data.setKey(f.nativeAutomations, 'jobs', [{ root: box, cwd: box }])
    await writeFile(join(temp, f.inboxDrafts), '{ kaputt')
    expect(await keep()).toEqual({ failed: [f.inboxDrafts] })
    expect(contentIn(data, f.nativeAutomations)).toEqual({ jobs: [{ root: box, cwd: box }] })
    expect(await readFile(join(temp, f.inboxDrafts), 'utf8')).toBe('{ kaputt')
  })

  it('lässt den Text eines Worktrees, der am alten Ort liegen blieb', async () => {
    const { data, keep } = stores()
    const ast = absolutePath(join(worktreesOf(box), 'ast'))
    writeMarkdownDraft(data, ast, write('Im Ast'))
    expect(await keep([kept, worktreesOf(box)])).toEqual({ failed: [] })
    expect(readMarkdownDraft(data, ast, 'notiz.md')).toMatchObject({ draft: { text: 'Im Ast' } })
  })

  it('löscht ohne neuen Ort weiter alles', async () => {
    const { data, plan, unsaved } = stores()
    writeMarkdownDraft(data, box, write('Gedanke'))
    data.setKey(f.nativeAutomations, 'jobs', [{ root: box, cwd: box }])
    await (
      await plan()
    )()
    expect(await unsaved(box)).toBe(0)
  })

  it('gibt einem Schlüssel aus dem Hash des Pfads den Hash des neuen, in derselben Schreibweise', async () => {
    const { data, keep } = stores()
    const spelled = (root: string) => [root, folderKey(root, platform), root.replaceAll('\\', '/')].map(sha256OfText)
    const entries = (root: string) => Object.fromEntries(spelled(root).map((key) => [key, { text: 'Gedanke' }]))
    data.update(f.markdownDrafts, () => entries(box))
    expect(await keep()).toEqual({ failed: [] })
    expect(contentIn(data, f.markdownDrafts)).toEqual(entries(kept))
  })
})

/**
 * Eine Datei eines Worktrees in der Vorschau zeigen (git/13), über den echten Vorschau-Wächter, die echten Fenster der
 * Ansicht und das Tor: mit und ohne Fenster, je Stufe, nur aus bekannten Worktrees und nie über eine fremde Vorschau.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createPreviewFields } from '@src/main/app/preview-fields'
import { createPreviewWatch } from '@src/main/explorer'
import { routeGit, type WorktreeRouteParts } from '@src/main/ipc/plugins/git/routes/git'
import type { WindowConnection } from '@src/main/ports/connection'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { git } from '@src/shared/contract/git'
import type { PreviewUpdate } from '@src/shared/explorer'
import { gitOfWorlds } from '@tests/fakes/git-world'
import { watchingOf } from '@tests/fakes/file-watching-services'
import { fakeViewWindows } from '@tests/fakes/views'
import { codex, ownAgent, owner } from '@tests/support/agent-api-example'
import { facesOf } from '@tests/support/board-faces'
import { gateOfGit } from '@tests/support/git-operations'
import { routeHarness } from '@tests/support/route-harness'

const FILE = entryPath('src/main.ts')
const OTHER = entryPath('src/neben.ts')
const OPERATION = 'git.show-worktree-file'

function setup() {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-baum-')))
  const at = (name: string) => absolutePath(join(root, name))
  const [environment, tree, foreign, foreignTree] = [at('projekt'), at('baum'), at('fremd'), at('fremder-baum')]
  const put = (folder: string, path: string, text: string) => {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  for (const folder of [environment, foreign]) put(folder, '.git/HEAD', 'ref: refs/heads/main\n')
  for (const folder of [environment, tree, foreign, foreignTree])
    for (const path of [FILE, OTHER]) put(folder, path, `// ${path} aus ${folder}\n`)
  /** Je Ordner der Worktree, den `git worktree list` dort nennt. */
  const trees = new Map<string, AbsolutePath>([
    [environment, tree],
    [foreign, foreignTree]
  ])
  const cli = gitOfWorlds((repo) => {
    const worktree = trees.get(repo)
    if (worktree) return { path: FILE, text: 'main', worktree }
    return [environment, tree, foreign, foreignTree].some((known) => known === repo)
      ? { path: FILE, text: 'main' }
      : undefined
  })
  const windows = fakeViewWindows()
  const pages: { page: WindowConnection; environment: { path: AbsolutePath; name: string } }[] = []
  const registry = { environmentOf: windows.environmentOf, environmentPages: () => pages }
  const previews = createPreviewWatch({
    watchingOf: watchingOf({ files: environmentFiles }),
    images: { forPage: () => ({ issue: () => undefined, revoke: () => {} }) } as never,
    scopeOf: windows.scopes.scopeOf,
    tickets: { issueTicket: () => ({ reason: 'unavailable' }) } as never
  })
  const previewFields = createPreviewFields({ views: windows.views, registry, previews: () => previews })
  const given = { cli, files: nodeGitFiles, previewFields }
  const gate = gateOfGit(given)
  const route = routeHarness<WindowConnection>((router) =>
    routeGit(router, {
      registry,
      lookUps: { operations: { gate: gate.forWindow, registry, scopeOf: windows.scopes.scopeOf } },
      ...{ reviewProfile: { files: {} }, holds: {}, worktrees: {}, shell: {}, approvals: {} }
    } as unknown as WorktreeRouteParts)
  )
  let opened = 0
  onTestFinished(() => {
    for (const { page } of pages) windows.scopes.scopeOf(page).dispose()
    rmSync(root, { recursive: true, force: true })
  })
  return {
    ...{ root, environment, tree, foreign, foreignTree, trees, previews, put },
    /** Ein Fenster dieses Ordners, das seine Ansicht gemeldet hat; `shown`: was seine Vorschau zeigte. */
    open(folder = environment) {
      const page = windows.open(++opened, folder, { focused: true })
      pages.push({ page, environment: { path: folder, name: '' } })
      windows.views.changed(page, { subject: { kind: 'grid', counts: {} }, included: true })
      const shown: PreviewUpdate[] = []
      page.send.mockImplementation((channel, value) => {
        if (channel === 'preview.update') shown.push(value as PreviewUpdate)
      })
      const show = (file = FILE, path: string = tree) =>
        route.call(git.showWorktreeFile, { slot: 'p1', path, file }, page)
      return { page, shown, show }
    },
    ask: (caller: object, input: object = {}, at = gate) =>
      at.answer({
        operation: OPERATION,
        caller: { ...caller, environment } as never,
        input: { path: tree, file: FILE, slot: 'p1', ...input }
      }),
    /** Ein Tor, dessen Register niemandem eine Stufe gibt; `required` nennt die verlangten. */
    closed() {
      const required: GrantLevel[] = []
      const check = (asked: { required: GrantLevel }) => {
        required.push(asked.required)
        return { reason: 'access-pending' as const, askable: false }
      }
      const access = { check, peek: check, onChange: () => ({ dispose: () => {} }) }
      return { required, gate: gateOfGit(given, access as never) }
    },
    faces: (level?: GrantLevel) => facesOf((access) => gateOfGit(given, access), level, environment)
  }
}
const textOf = (update: PreviewUpdate | undefined) =>
  update?.preview.kind === 'text' ? update.preview.text : update?.preview.kind
const shownValue = { ok: true, value: { outcome: 'shown' } }

it('ohne Fenster antwortet sie jedem mit `no-window`; ein Fenster eines anderen Ordners bleibt zu', async () => {
  const world = setup()
  for (const caller of [codex, ownAgent, owner]) expect(await world.ask(caller)).toEqual({ reason: 'no-window' })
  const { page } = world.open(world.foreign)
  for (const caller of [codex, ownAgent]) {
    expect(await world.ask(caller)).toEqual({ reason: 'no-window' })
    expect(await world.ask(caller, { window: page.id })).toEqual({ reason: 'outside-scope' })
  }
  expect(world.previews.shownIn(page, 'p1')).toBeUndefined()
})

it('das Fenster richtet sein Feld ein; danach liest es jeder mit „Ansicht“ neu, ohne den Inhalt zu bekommen', async () => {
  const world = setup()
  const { shown, show } = world.open()
  expect(await world.ask(codex)).toEqual({ reason: 'not-visible' })
  expect(await show()).toEqual({ kind: 'shown' })
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe(`// ${FILE} aus ${world.tree}\n`))
  for (const caller of [codex, ownAgent]) {
    const before = shown.length
    expect(await world.ask(caller)).toEqual(shownValue)
    await vi.waitFor(() => expect(shown.length).toBeGreaterThan(before))
    expect(shown.at(-1)).toMatchObject({ slot: 'p1', path: FILE })
  }
  // Ein anderes Feld und eine andere Datei sind nicht gemeint.
  expect(await world.ask(codex, { slot: 'p2' })).toEqual({ reason: 'not-visible' })
  expect(await world.ask(codex, { file: OTHER })).toEqual({ reason: 'not-visible' })
})

it('Fenster und CLI bekommen dieselbe Antwort; ohne Stufe erfährt die CLI nur den Grund des Registers', async () => {
  const world = setup()
  const input = { path: world.tree, file: FILE, slot: 'p1' }
  const { window, cli } = await world.faces('view')
  for (const ask of [window, cli]) expect(await ask(OPERATION, input)).toEqual({ reason: 'no-window' })
  const { page } = world.open()
  expect(await window(OPERATION, input)).toEqual({ outcome: 'shown' })
  expect(await cli(OPERATION, input)).toEqual({ outcome: 'shown' })
  world.trees.delete(world.environment)
  for (const ask of [window, cli]) expect(await ask(OPERATION, input)).toEqual({ reason: 'unknown-worktree' })
  expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.tree, entry: FILE })
  const none = await world.faces()
  expect(await none.cli(OPERATION, input)).toEqual({ reason: 'access-pending' })
})

it('ohne „Ansicht“ kommt für jede Art von Aufrufer derselbe Grund, gleich ob es Fenster, Feld und Datei gibt', async () => {
  const world = setup()
  const { required, gate } = world.closed()
  const refused = { reason: 'access-pending' }
  for (const caller of [codex, ownAgent]) expect(await world.ask(caller, {}, gate)).toEqual(refused)
  const { shown, show } = world.open()
  await show()
  await vi.waitFor(() => expect(shown).toHaveLength(1))
  for (const caller of [codex, ownAgent])
    for (const input of [{}, { slot: 'p2' }, { path: world.foreignTree }, { file: 'src/fehlt.ts' }])
      expect(await world.ask(caller, input, gate)).toEqual(refused)
  expect(new Set(required)).toEqual(new Set(['view']))
  expect(shown).toHaveLength(1)
})

it('nur Dateien aus Worktrees, die der Kern für diese Umgebung kennt', async () => {
  const world = setup()
  const { page, shown, show } = world.open()
  const outside = [world.foreignTree, world.foreign, world.environment, join(world.tree, 'src'), '/etc']
  for (const path of outside) {
    expect(await world.ask(owner, { path }), path).toEqual({ reason: 'unknown-worktree' })
    expect(await show(FILE, path), path).toEqual({ kind: 'unknown' })
    for (const caller of [codex, ownAgent])
      expect(await world.ask(caller, { path }), path).toEqual({ reason: 'not-visible' })
  }
  symlinkSync(join(world.foreign, FILE), join(world.tree, 'hinaus.ts'))
  for (const file of ['../projekt/src/main.ts', 'hinaus.ts', 'src/fehlt.ts']) {
    expect(await world.ask(owner, { file }), file).toEqual({ reason: 'not-found' })
    expect(await show(entryPath(file)), file).toEqual({ kind: 'unknown' })
  }
  expect(world.previews.shownIn(page, 'p1')).toBeUndefined()
  expect(shown).toEqual([])
})

it('führt die gezeigte Datei inzwischen aus dem Worktree hinaus, liest auch ein anderer sie nicht neu', async () => {
  const world = setup()
  const { shown, show } = world.open()
  await show()
  await vi.waitFor(() => expect(shown).toHaveLength(1))
  rmSync(join(world.tree, FILE))
  symlinkSync(join(world.foreign, FILE), join(world.tree, FILE))
  for (const caller of [codex, ownAgent]) expect(await world.ask(caller)).toEqual({ reason: 'not-found' })
  expect(shown.map(textOf)).not.toContain(`// ${FILE} aus ${world.foreign}\n`)
})

it('zeigt das Feld etwas anderes, tauscht kein anderer seinen Text: Editor, Ticketkopie, andere Datei', async () => {
  const world = setup()
  const { page, shown } = world.open()
  for (const [root, entry, ticketCopy] of [
    [world.environment, FILE, false],
    [world.tree, FILE, true],
    [world.tree, OTHER, false]
  ] as const) {
    world.previews.showPreview(root, 'p1', entry, page, ticketCopy)
    await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe(`// ${entry} aus ${root}\n`))
    const before = shown.length
    for (const caller of [codex, ownAgent]) expect(await world.ask(caller)).toEqual({ reason: 'not-visible' })
    expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root, entry, ticketCopy })
    expect(shown).toHaveLength(before)
  }
})

it('ein fremder Aufruf verdrängt die Anfrage des Fensters nicht, gleich wer zuerst fragte', async () => {
  const world = setup()
  const { page, shown, show } = world.open()
  await show()
  for (const [file, clientFirst] of [
    [OTHER, false],
    [FILE, true]
  ] as const) {
    const before = world.previews.shownIn(page, 'p1')!.entry
    const foreign = () => world.ask(codex, { file: before })
    const asked = clientFirst ? [foreign(), show(file)] : [show(file), foreign()]
    expect((await Promise.all(asked))[clientFirst ? 1 : 0]).toEqual({ kind: 'shown' })
    expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.tree, entry: file })
    await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe(`// ${file} aus ${world.tree}\n`))
  }
  const current = world.previews.begin(page, 'p1')
  expect(await world.ask(codex)).toEqual(shownValue)
  expect(current()).toBe(true)
})

it('meldet das Feld während des Suchens anderes, ist die Antwort `stale`, und kein Wächter startet', async () => {
  const world = setup()
  const { page, show } = world.open()
  const closing = show()
  // Die nächste Nachricht des Fensters: Das Feld schließt.
  await new Promise(setImmediate)
  world.previews.showPreview(world.environment, 'p1', undefined, page)
  expect(await closing).toEqual({ kind: 'stale' })
  expect(world.previews.shownIn(page, 'p1')).toBeUndefined()
  await show()
  const refreshing = world.ask(codex)
  await new Promise(setImmediate)
  world.previews.showPreview(world.environment, 'p1', FILE, page)
  expect(await refreshing).toEqual({ ok: true, value: { outcome: 'stale' } })
  expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.environment })
})

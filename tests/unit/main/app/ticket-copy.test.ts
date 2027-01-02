/**
 * Die Ticketdatei eines Worktrees zeigen und ihren Pfad nennen (workflow-board/83), über den echten Vorschau-Wächter,
 * die echten Fenster der Ansicht und das Tor: mit und ohne Fenster, je Stufe, und nie über eine fremde Vorschau.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createPreviewFields } from '@src/main/app/preview-fields'
import { createTicketCopyViews } from '@src/main/app/ticket-copy-views'
import { createPreviewWatch } from '@src/main/explorer'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import type { WindowConnection } from '@src/main/ports/connection'
import type { GrantLevel } from '@src/shared/agent-api/access'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { workflow } from '@src/shared/contract/workflow'
import type { PreviewUpdate } from '@src/shared/explorer'
import type { ViewWithChanges } from '@src/shared/workflow/worktree-tickets'
import { boardParts, boardServicesOver, servicesOf } from '@tests/fakes/agent-board'
import { watchingOf } from '@tests/fakes/file-watching-services'
import { fakeViewWindows } from '@tests/fakes/views'
import { codex, ownAgent, owner } from '@tests/support/agent-api-example'
import { routeHarness } from '@tests/support/route-harness'
import { gateOfBoard, windowOperations } from '@tests/support/window-operations'

const TICKET = entryPath('.scratch/a/issues/01-a.md')
const MAIN = entryPath('.scratch/a/issues/02-b.md')

function setup(level: GrantLevel = 'view') {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-kopie-')))
  const [environment, tree, foreign] = ['projekt', 'baum', 'fremd'].map((name) => absolutePath(join(root, name))) as [
    AbsolutePath,
    AbsolutePath,
    AbsolutePath
  ]
  const put = (folder: string, path: string, text: string) => {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  for (const folder of [environment, foreign]) for (const path of [TICKET, MAIN]) put(folder, path, `# Haupt ${path}\n`)
  put(tree, TICKET, '# Aus dem Baum\n')
  const view = {
    ...{ path: tree, owner: { kind: 'feature', feature: 'a' }, branch: 'neu', base: 'main', state: null, since: 1 },
    ...{ changed: [TICKET], committed: [] }
  } as unknown as ViewWithChanges
  const windows = fakeViewWindows()
  const pages: { page: WindowConnection; environment: { path: AbsolutePath; name: string } }[] = []
  const registry = { environmentOf: windows.environmentOf, environmentPages: () => pages }
  const previews = createPreviewWatch({
    watchingOf: watchingOf({ files: environmentFiles }),
    images: { forPage: () => ({ issue: () => undefined, revoke: () => {} }) } as never,
    scopeOf: windows.scopes.scopeOf,
    tickets: { issueTicket: () => ({ reason: 'unavailable' }) } as never
  })
  const copies = createTicketCopyViews(
    createPreviewFields({ views: windows.views, registry, previews: () => previews })
  )
  const views = [view]
  const parts = boardParts(environmentFiles, [], views)
  const services = servicesOf(boardServicesOver(parts), () => [environment, foreign])
  const access = {
    check: ({ required }: { required: GrantLevel }) =>
      required === 'view' || level !== 'view'
        ? { ok: true as const, level }
        : { reason: 'access-pending' as const, askable: false },
    peek: () => ({ ok: true as const, level }),
    onChange: () => ({ dispose: () => {} })
  }
  const gate = gateOfBoard(services, access as never, copies)
  const openPath = vi.fn(async (_path: string) => null)
  const route = routeHarness<WindowConnection>((router) =>
    routeWorkflow(router, {
      ...{ ...parts, services, registry, shell: { openPath } },
      operations: windowOperations(services, registry as never, windows.scopes.scopeOf, copies)
    } as unknown as WorkflowParts)
  )
  let opened = 0
  onTestFinished(() => {
    for (const { page } of pages) windows.scopes.scopeOf(page).dispose()
    services.dispose()
    rmSync(root, { recursive: true, force: true })
  })
  return {
    ...{ environment, tree, foreign, views, previews, openPath, route, put },
    /** Ein Fenster dieses Ordners, das seine Ansicht gemeldet hat; `shown`: was seine Vorschau zuletzt zeigte. */
    open(folder = environment) {
      const page = windows.open(++opened, folder, { focused: true })
      pages.push({ page, environment: { path: folder, name: '' } })
      windows.views.changed(page, { subject: { kind: 'grid', counts: {} }, included: true })
      const shown: PreviewUpdate[] = []
      page.send.mockImplementation((channel, value) => {
        if (channel === 'preview.update') shown.push(value as PreviewUpdate)
      })
      return { page, shown }
    },
    show: (caller: object, input: object = {}) =>
      gate.answer({
        operation: 'board.show-ticket-copy',
        caller: { ...caller, environment } as never,
        input: { ticket: TICKET, slot: 'p1', ...input }
      }),
    copy: (caller: object, ticket: string = TICKET) =>
      gate.answer({ operation: 'board.ticket-copy', caller: { ...caller, environment } as never, input: { ticket } })
  }
}
const textOf = (update: PreviewUpdate | undefined) =>
  update?.preview.kind === 'text' ? update.preview.text : update?.preview.kind

it('ohne Fenster antwortet sie jedem mit `no-window`; ein Fenster eines anderen Ordners bleibt zu', async () => {
  const world = setup()
  for (const caller of [codex, ownAgent, owner]) expect(await world.show(caller)).toEqual({ reason: 'no-window' })
  const { page } = world.open(world.foreign)
  for (const caller of [codex, ownAgent]) {
    expect(await world.show(caller)).toEqual({ reason: 'no-window' })
    expect(await world.show(caller, { window: page.id })).toEqual({ reason: 'outside-scope' })
  }
  expect(world.previews.shownIn(page, 'p1')).toBeUndefined()
})

it('das Fenster richtet sein Feld ein; danach erreicht es jeder mit „Ansicht“, und der Text kommt aus dem Worktree', async () => {
  const world = setup()
  const { page, shown } = world.open()
  expect(await world.show(codex)).toEqual({ reason: 'not-visible' })
  expect(await world.route.call(workflow.showTicketCopy, { slot: 'p1', path: TICKET }, page)).toEqual({
    ...{ kind: 'shown', worktree: world.tree }
  })
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe('# Aus dem Baum\n'))
  for (const caller of [codex, ownAgent]) {
    const before = shown.length
    expect(await world.show(caller)).toMatchObject({ value: { outcome: 'shown', worktree: world.tree } })
    await vi.waitFor(() => expect(shown.length).toBeGreaterThan(before))
    expect(shown.at(-1)).toMatchObject({ slot: 'p1', path: TICKET })
  }
  // Ein anderes Feld und ein anderes Ticket sind nicht gemeint.
  expect(await world.show(codex, { slot: 'p2' })).toEqual({ reason: 'not-visible' })
  expect(await world.show(codex, { ticket: MAIN })).toEqual({ reason: 'not-visible' })
})

it('gilt inzwischen eine andere Fassung, bleibt das Feld für jeden anderen, wie es ist, und folgt seiner Datei weiter', async () => {
  const world = setup()
  const { page, shown } = world.open()
  await world.route.call(workflow.showTicketCopy, { slot: 'p1', path: TICKET }, page)
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe('# Aus dem Baum\n'))
  const [view] = world.views.splice(0)
  for (const caller of [codex, ownAgent])
    expect(await world.show(caller)).toMatchObject({ value: { outcome: 'main', worktree: null } })
  world.put(world.foreign, TICKET, '# Anderer Baum\n')
  world.views.push({ ...view!, path: world.foreign })
  for (const caller of [codex, ownAgent]) expect(await world.show(caller)).toEqual({ reason: 'not-visible' })
  expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.tree, entry: TICKET })
  world.put(world.tree, TICKET, '# Geändert im Baum\n')
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe('# Geändert im Baum\n'), { timeout: 5_000 })
  expect(shown.map(textOf)).not.toContain('# Anderer Baum\n')
})

it('ein fremder Aufruf verdrängt die Anfrage des Fensters nicht, gleich wer zuerst fragte', async () => {
  const world = setup()
  const { page, shown } = world.open()
  const ask = () => world.route.call(workflow.showTicketCopy, { slot: 'p1', path: TICKET }, page)
  await ask()
  const [view] = world.views.splice(0)
  for (const [folder, clientFirst] of [
    [world.foreign, false],
    [world.tree, true]
  ] as const) {
    world.put(folder, TICKET, `# Jetzt aus ${folder}\n`)
    world.views.splice(0, 1, { ...view!, path: folder })
    const asked = clientFirst ? [world.show(codex), ask()] : [ask(), world.show(codex)]
    const byWindow = (await Promise.all(asked))[clientFirst ? 1 : 0]
    expect(byWindow).toEqual({ kind: 'shown', worktree: folder })
    expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: folder })
    await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe(`# Jetzt aus ${folder}\n`))
  }
  // Auch wenn er dieselbe Fassung neu liest, während das Fenster noch sucht.
  const current = world.previews.begin(page, 'p1')
  expect(await world.show(codex)).toMatchObject({ value: { outcome: 'shown' } })
  expect(current()).toBe(true)
})

it('eine Datei, die der Nutzer selbst aus einem Worktree öffnete, ist keine Kopie des Tickets', async () => {
  const world = setup()
  const { page, shown } = world.open()
  world.put(world.foreign, TICKET, '# Anderer Baum\n')
  world.previews.showPreview(world.foreign, 'p1', TICKET, page)
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toBe('# Anderer Baum\n'))
  for (const caller of [codex, ownAgent]) expect(await world.show(caller)).toEqual({ reason: 'not-visible' })
  expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.foreign })
})

it('zeigt das Feld dieselbe Datei aus dem Hauptordner, etwa im Editor, tauscht kein anderer ihren Text', async () => {
  const world = setup()
  const { page, shown } = world.open()
  world.previews.showPreview(world.environment, 'p1', TICKET, page)
  await vi.waitFor(() => expect(textOf(shown.at(-1))).toContain('# Haupt'))
  const before = shown.length
  for (const caller of [codex, ownAgent]) expect(await world.show(caller)).toEqual({ reason: 'not-visible' })
  expect(world.previews.shownIn(page, 'p1')).toMatchObject({ root: world.environment, entry: TICKET })
  expect(shown).toHaveLength(before)
})

it('eine lesende Operation nennt Worktree und Pfad, genau den, den das Fenster im System öffnet', async () => {
  const world = setup('see')
  const { page } = world.open()
  const file = join(world.tree, TICKET)
  for (const caller of [codex, ownAgent, owner])
    expect(await world.copy(caller)).toMatchObject({ value: { worktree: world.tree, file } })
  expect(await world.route.call(workflow.openTicketFile, { path: TICKET }, page)).toEqual({ kind: 'opened' })
  expect(world.openPath).toHaveBeenCalledExactlyOnceWith(file)
  // Gilt der Hauptordner, nennt sie ihn, und das Fenster öffnet nichts: Es zeigt die Datei selbst.
  expect(await world.copy(codex, MAIN)).toMatchObject({
    value: { worktree: null, file: join(world.environment, MAIN) }
  })
  expect(await world.route.call(workflow.openTicketFile, { path: MAIN }, page)).toEqual({ kind: 'main' })
  expect(world.openPath).toHaveBeenCalledOnce()
  world.put(world.environment, 'src/a.txt', 'kein Ticket')
  world.put(world.environment, 'andere/a/issues/01-a.md', '# Nicht vom Board\n')
  const others = ['src/a.txt', 'andere/a/issues/01-a.md']
  for (const none of [...others, '.scratch/a/issues/99-fehlt.md', '../fremd/.scratch/a/issues/01-a.md'])
    expect(await world.copy(codex, none)).toEqual({ reason: 'not-found' })
})

it('ein Bild des Tickets öffnet das Fenster aus demselben Ordner', async () => {
  const world = setup()
  const { page } = world.open()
  world.put(world.tree, '.scratch/a/issues/assets/01-a-1.gif', 'GIF89a')
  const input = { ticket: TICKET, src: 'assets/01-a-1.gif' }
  expect(await world.route.call(workflow.openTicketImage, input, page)).toEqual({ kind: 'opened' })
  expect(world.openPath).toHaveBeenCalledExactlyOnceWith(join(world.tree, '.scratch/a/issues/assets/01-a-1.gif'))
  expect(await world.route.call(workflow.openTicketImage, { ...input, ticket: MAIN }, page)).toEqual({ kind: 'main' })
})

it('mit „Ansicht“ zeigt sie, den Pfad nennt erst „Sehen“', async () => {
  const world = setup('view')
  expect(await world.copy(codex)).toEqual({ reason: 'access-pending' })
  expect(await world.show(codex)).toEqual({ reason: 'no-window' })
})

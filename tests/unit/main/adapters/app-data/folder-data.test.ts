/**
 * ADR 0048: Nach dem Löschen einer Sandbox nennt keine Datei des Profils sie noch, und die Daten anderer Ordner sind,
 * wie sie waren. Gefüllt über die echten Speicher in einem Temp-Ordner, dann jede Datei darin durchsucht.
 */
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { autopilotLocks } from '@src/main/adapters/app-data/autopilot-locks'
import { jsonFolderData } from '@src/main/adapters/app-data/folder-data'
import { FOLDER_RULES } from '@src/main/adapters/app-data/folder-rules'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { createImportStore } from '@src/main/adapters/sqlite/import-store'
import { APP_FILES, type AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { FeedbackDraft } from '@src/shared/feedback'
import { folderKey, pathPlatformFor } from '@src/shared/path-containment'
import { asObject } from '@src/shared/util/as-object'
import { sid } from '@tests/fakes/session-id'
import { contentIn } from '@tests/fakes/app-data'

const platform = pathPlatformFor(process.platform)
const sha = (text: string) => createHash('sha256').update(text).digest('hex')

let temp: string
let userData: string
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folder-data-')))
  userData = join(temp, 'userData')
  await mkdir(userData)
})
afterEach(() => rm(temp, { recursive: true, force: true, maxRetries: 3 }))

const file = (...parts: string[]) => absolutePath(join(userData, ...parts))

function stores() {
  const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
  const data = createAppData((name) => file(name))
  return { log, data, profile: jsonProfile(data, log, platform), folders: jsonFolderData(data, file, log, platform) }
}
type Stores = ReturnType<typeof stores>

/** Was über einen Zugang des Profils in den Speicher kommt, für eine Umgebung. */
function fillProfile({ profile, data }: Stores, root: AbsolutePath, name: string) {
  const { reviews, windows, extensions, worktrees, studio, inbox, editor } = profile
  profile.recents.environments.remember(root, 1)
  profile.openProjects.save([...profile.openProjects.read(), root])
  profile.recents.items.remember(root, { kind: 'file', id: 'a.md' }, 1)
  reviews.history.set(root, true)
  reviews.saveTimes(root, '.scratch', { a: 1 })
  reviews.independent(() => 1).setEnabled(root, true)
  profile.costs.saveBook(root, { sessions: {}, links: {} })
  // Auch eine alte Installation kann nach dem Umzug noch eine Verknüpfung hinterlassen.
  data.setKey(APP_FILES.epicSessions, root, { epic: [sid(`epic-${name}`)] })
  profile.costs.epics.link(root, 'epic', sid(`epic-${name}`))
  profile.boardSessions.link(root, [{ kind: 'feature', id: 'a', title: 'A', session: sid(`board-${name}`) }])
  profile.interactions.settings.update(root, () => ({ enabled: true }))
  windows.sidebar.remember(root, { kind: 'shell', shell: 'test' })
  windows.tabs.save(root, { tabs: [], active: null } as unknown as Parameters<typeof windows.tabs.save>[1])
  extensions.saveTrust(root, { probe: 'a'.repeat(64) })
  extensions.grant(name, { environment: root, target: { id: 'probe', place: 'folder' } } as Parameters<
    typeof extensions.grant
  >[1])
  worktrees.save(root, { [`${folderKey(root, platform)}.worktrees/ast`]: { portBase: 4000 } })
  worktrees.saveApprovals(root, [['npm install']])
  studio.assignments.assign(root, 'prototyp', sid(`studio-${name}`))
  studio.selectRule(root, { gap: 4, revision: 1, definition: 'x' })
  studio.remember(sid(`tool-${name}`), { key: 'a', environment: root, root })
  inbox.setView(root, inbox.view(root))
  inbox.setDeferrals(root, {})
  inbox.setBackground(`inbox-${name}`, true)
  inbox.setStopped(root, true)
  const history = editor.history(root)
  history.store([], '00000000-0000-4000-8000-000000000001', 'alt')
  editor.confirm(root, 'notiz', 'v1')
}

/** Dateien mit strengem Inhalt: Hier zählt nur, wo der Ordner steht. */
function fillShapes({ data }: Stores, root: AbsolutePath, name: string) {
  const list = (target: AppFile, at: string, entry: object) =>
    data.update(target, (current) => {
      const all = asObject(current)
      return { ...all, [at]: [...(Array.isArray(all[at]) ? all[at] : []), entry] }
    })
  const record = (target: AppFile, at: string, key: string, entry: unknown) =>
    data.update(target, (current) => {
      const all = asObject(current)
      return { ...all, [at]: { ...asObject(all[at]), [key]: entry } }
    })
  const key = folderKey(root, platform)
  const tuple = (...rest: string[]) => JSON.stringify([root, ...rest])
  const f = APP_FILES
  data.setKey(f.pullRequestWatch, root, { a: 1 })
  for (const target of [f.windowState, f.newSession, f.workflow, f.layouts, f.providerPolicy, f.studioHandoffs])
    data.setKey(target, root, { a: 1 })
  for (const target of [
    f.autopilot,
    f.autopilotRuns,
    f.autopilotRunCounts,
    f.autopilotDecisions,
    f.autopilotQuestions,
    f.folderSettings
  ])
    data.setKey(target, key, { a: 1 })
  data.setKey(f.workspaceLibrary, `folder:${root}`, { a: 1 })
  data.setKey(f.providerSettings, `folder:${root}`, { a: 1 })
  data.setKey(f.providerSettings, `last:${root}`, { a: 1 })
  data.setKey(f.providerSettings, `account:${root}`, 'claude')
  data.setKey(f.providerSettings, `accounts:${root}`, ['claude'])
  data.setKey(f.reviewHistoryOff, sha(root), true)
  for (const target of [f.assignments, f.reviewChatLinks, f.pointEvidence, f.reviewCompletions, f.inboxDrafts])
    data.setKey(target, tuple('t.md'), { a: 1 })
  data.setKey(f.reviewNotes, tuple('t.md'), { a: 1 })
  data.setKey(f.reviewNotes, tuple('t.md', 'returns'), { a: 1 })
  data.setKey(f.fileReviews, tuple('t.md', join(`${root}.worktrees`, 'ast')), { a: 1 })
  data.setKey(f.extraChoices, tuple('t.md', root, 'x', 'head'), [])
  data.setKey(f.markdownDrafts, tuple('entwurf.md'), { a: 1 })
  list(f.workflowTriggers, 'entries', { id: name, environment: root })
  list(f.workflowProposals, 'entries', { id: name, environment: root })
  list(f.workflowGrantRequests, 'requests', { id: name, environment: root })
  list(f.workflowGrantRequests, 'approvals', { workflow: name, environment: root })
  list(f.workflowPolicy, 'projects', { environment: root })
  list(f.workflowRuns, 'runs', { environment: root, run: {} })
  list(f.routines, 'rows', { root })
  for (const id of [tuple('new:'), sid('chat-' + name)])
    data.setKey(f.nativeDrafts, id, { environment: root, cwd: root, draft: { text: name } })
  list(f.nativeAutomations, 'jobs', { root, cwd: root })
  list(f.personaEvidence, 'entries', { path: root, persona: name })
  list(f.personaDrafts, 'entries', { path: join(root, 'personas', 'a.md') })
  list(f.interviews, 'folders', { path: root })
  list(f.researchPool, 'environments', { path: root })
  record(f.interactions, 'environments', root, { a: 1 })
  record(f.interactionTemplates, 'projects', root, [])
  record(f.whiteboardViews, 'project', root, { all: { pinned: ['a'], order: [] } })
  record(f.interactionComponents, 'environments', root, [])
  data.setKey(f.sessionServerFiles, `session-${name}`, { key: 'a', cwd: root })
  data.setKey(f.interactionSessions, `session-${name}`, { key: 'a', cwd: root })
  data.update('extension-data/probe/data.json', (current) => ({
    data: { ...asObject(asObject(current)['data']), [root]: 1 }
  }))
  data.setKey('extension-data/probe/settings.json', root, 1)
  for (const own of ['access', 'roles', 'setup'] as const)
    data.setKey(`inbox-${own}-inbox-${name}.json`, `inbox-${name}`, {})
}

/** Dateien, deren Name aus dem Pfad entsteht. */
async function fillFiles(root: AbsolutePath, name: string) {
  for (const open of [
    inboxJournal(file),
    ...['claims', 'publication', 'checkpoint', 'environment'].map((kind) =>
      inboxJournal((...parts) => file(`inbox-${kind}`, ...parts))
    )
  ]) {
    const journal = await open(root)
    if (!('reason' in journal)) await journal.close()
  }
  for (const kind of ['claims', 'publication']) {
    await mkdir(file('inbox-identities'), { recursive: true })
    await writeFile(file('inbox-identities', `${kind}-${sha(root)}`), '1')
  }
  await mkdir(file('inbox-owners', `inbox-${name}`), { recursive: true })
  await writeFile(file('inbox-owners', `inbox-${name}`, 'owner'), '1')
  await mkdir(file('inbox-roots'), { recursive: true })
  const binding = { id: `inbox-${name}`, root, context: root, identity: '1:1', git: true }
  await writeFile(file('inbox-roots', sha(root)), JSON.stringify(binding))
  await mkdir(file('studio-captures', sha(root)), { recursive: true })
  await writeFile(file('studio-captures', sha(root), 'a.png'), 'png')
  await mkdir(file('workflow-runs', sha(root)), { recursive: true })
  await writeFile(file('workflow-runs', sha(root), '2026-12-29.jsonl'), JSON.stringify({ ids: ['a'], runs: [root] }))
  const locks = autopilotLocks(file('autopilot-locks'))
  expect(locks.acquire(root)).toBe(true)
  locks.dispose()
  const store = createImportStore(file('outside-file-sync'))
  await store.setBudget(root, 1000)
  store.dispose()
  const db = new DatabaseSync(file('outside-file-sync', 'imports.sqlite'))
  db.prepare('INSERT INTO runs VALUES(?,?,?)').run(root, name, '{}')
  db.prepare('INSERT INTO items VALUES(?,?,0,?)').run(root, name, '{}')
  db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(root, name, '{}')
  db.close()
}

async function fill(all: Stores, root: AbsolutePath, name: string) {
  await mkdir(root, { recursive: true })
  fillProfile(all, root, name)
  fillShapes(all, root, name)
  await fillFiles(root, name)
}

/** Jede Datei des Profils mit Inhalt; JSON gelesen, die Tabelle der Importe als Zeilen. */
async function profileContent(): Promise<Record<string, unknown>> {
  const found: Record<string, unknown> = {}
  for (const entry of await readdir(userData, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const name = path.slice(userData.length + 1).replaceAll('\\', '/')
    if (/imports\.sqlite-|\.json\.lock/.test(name)) continue
    if (name.endsWith('imports.sqlite')) {
      const db = new DatabaseSync(path)
      found[name] = ['runs', 'items', 'profiles'].map((table) => db.prepare(`SELECT env, id FROM ${table}`).all())
      db.close()
    } else if (name.endsWith('.lock')) found[name] = ''
    else {
      const text = await readFile(path, 'utf8')
      found[name] = name.endsWith('.json') ? JSON.parse(text) : text
    }
  }
  return found
}

/** Alles, woran ein Ordner in den Daten zu erkennen wäre. */
function traces(folder: string): string[] {
  const spelled = [folder, folder.replaceAll('\\', '/'), folderKey(folder, platform), folder.toLowerCase()]
  return [
    ...new Set(spelled.flatMap((path) => [path, JSON.stringify(path).slice(1, -1), sha(path), sha(path).slice(0, 32)]))
  ]
}

describe('Daten zu verschwindenden Ordnern', () => {
  // Füllt vier Profile mit echten Dateien; auf einem ausgelasteten Windows dauert das bis 15 s.
  it(
    'entfernt jede Spur der Sandbox und ihrer Worktrees und lässt die Daten anderer Ordner',
    { timeout: 60_000 },
    async () => {
      const all = stores()
      const sandbox = absolutePath(join(temp, 'Boxen', 'sandbox-abc234'))
      const worktrees = absolutePath(`${sandbox}.worktrees`)
      const worktree = absolutePath(join(worktrees, 'Ast'))
      // Der eine teilt nur den Anfang des Namens, der andere ist ein gewöhnlicher Ordner.
      await fill(all, absolutePath(`${sandbox}5`), 'zwilling')
      await fill(all, absolutePath(join(temp, 'projekt')), 'nachbar')
      const before = await profileContent()
      await fill(all, sandbox, 'box')
      await fill(all, worktree, 'ast')
      all.profile.extensions.saveDevelopment({ folder: absolutePath(join(sandbox, 'erweiterung')) })
      all.profile.workflows.workspaces.change((current) => ({
        slots: { ...current?.slots, frei: { path: worktree, branch: 'ast' } }
      }))

      const forget = await all.folders.plan([sandbox, worktrees])
      // Berechnen allein ändert nichts, und das Entfernen braucht die Ordner nicht mehr.
      expect(JSON.stringify(await profileContent())).toContain('inbox-box')
      await rm(join(temp, 'Boxen', 'sandbox-abc234'), { recursive: true })
      await rm(worktrees, { recursive: true })
      expect(await forget()).toEqual({ failed: [] })
      expect(all.log.error).not.toHaveBeenCalled()

      const after = await profileContent()
      const text = JSON.stringify(after)
      // Der Zwilling beginnt mit demselben Text; ohne ihn darf der Pfad nirgends mehr stehen.
      const own = text.replaceAll(/sandbox-abc2345/gi, 'zwilling')
      for (const trace of [...traces(sandbox), ...traces(worktrees), ...traces(worktree)])
        expect(own).not.toContain(trace)
      const { 'workflow-workspaces.json': slots, 'extension-development.json': development, ...rest } = after
      expect(slots).toEqual({ version: 1, slots: { frei: null } })
      expect(development).toEqual({ version: 1 })
      expect(rest).toEqual(before)
    }
  )

  it('hat für jede Datei mit einer Regel einen Fall oben, damit keine Regel ins Leere zeigt', async () => {
    const all = stores()
    await fill(all, absolutePath(join(temp, 'projekt')), 'nachbar')
    all.profile.extensions.saveDevelopment({ folder: absolutePath(temp) })
    all.profile.workflows.workspaces.change(() => ({ slots: { a: null } }))
    const filled = new Set(await readdir(userData))
    const ruled = Object.entries(FOLDER_RULES).filter(([, rule]) => rule.fate !== 'kept')
    const missing = ruled.map(([name]) => APP_FILES[name as keyof typeof APP_FILES]).filter((name) => !filled.has(name))
    expect(missing).toEqual([])
    for (const [, rule] of Object.entries(FOLDER_RULES)) if ('because' in rule) expect(rule.because).not.toBe('')
  })

  it('geht nach einem gescheiterten Speicher weiter und lässt ihn unverändert', async () => {
    const all = stores()
    const root = absolutePath(join(temp, 'sandbox-abc234'))
    await fill(all, root, 'box')
    await writeFile(file('layouts.json'), '{ kaputt')
    const forget = await all.folders.plan([root])
    expect(await forget()).toEqual({ failed: ['layouts.json'] })
    expect(all.log.error).toHaveBeenCalledTimes(1)
    expect(await readFile(file('layouts.json'), 'utf8')).toBe('{ kaputt')
    expect(contentIn(all.data, 'window-state.json')).toEqual({})
    expect(all.profile.recents.environments.list()).toEqual({ value: [] })
  })

  it('behält Rückmeldungen zur App auch beim Löschen einer Sandbox', async () => {
    const { profile, folders } = stores()
    const draft: FeedbackDraft = {
      id: '00000000-0000-4000-8000-000000000001',
      revision: 1,
      updatedAt: 1,
      fields: {
        kind: 'problem',
        title: 'Rückmeldung',
        description: 'Erste Fassung',
        steps: 'Öffnen',
        includeVersion: true,
        includeSystem: false
      },
      status: { kind: 'draft' }
    }
    const sandbox = absolutePath(join(temp, 'sandbox'))
    await mkdir(sandbox)
    expect(profile.feedbackDrafts.change(() => ({ drafts: [draft] }))).toBe('saved')
    const forget = await folders.plan([sandbox])
    await rm(sandbox, { recursive: true })
    expect(await forget()).toEqual({ failed: [] })
    expect(stores().profile.feedbackDrafts.read()).toStrictEqual({ value: { drafts: [draft] } })
  })

  it('schreibt nichts, wenn zu dem Ordner nichts da ist', async () => {
    const all = stores()
    await fill(all, absolutePath(join(temp, 'projekt')), 'nachbar')
    const update = vi.spyOn(all.data, 'update')
    const before = await readFile(file('layouts.json'), 'utf8')
    expect(await (await all.folders.plan([absolutePath(join(temp, 'fremd'))]))()).toEqual({ failed: [] })
    expect(update).toHaveBeenCalled()
    expect(await readFile(file('layouts.json'), 'utf8')).toBe(before)
  })
})

it('nimmt mit einem Ordner auch die unlesbaren Zeilen des Registers und ihre Zuordnungen fort (sessions/102)', async () => {
  const [gone, stays] = [absolutePath(join(temp, 'weg')), absolutePath(join(temp, 'bleibt'))]
  const { data, folders } = stores()
  const raw = { id: 'fremd', lifecycle: 'paused' }
  const both = <T>(value: T) => ({ [gone]: value, [stays]: value })
  data.update(APP_FILES.sessionRegister, () => ({
    ...{ format: 1, byEnvironment: both([raw]), turnOwners: both({ fremd: 5, hosts: {} }) }
  }))
  expect(await (await folders.plan([gone]))()).toEqual({ failed: [] })
  expect(data.read(APP_FILES.sessionRegister)).toMatchObject({
    value: { byEnvironment: { [stays]: [raw] }, turnOwners: { [stays]: { fremd: 5, hosts: {} } } }
  })
  expect(JSON.stringify(data.read(APP_FILES.sessionRegister))).not.toContain(JSON.stringify(gone).slice(1, -1))
})

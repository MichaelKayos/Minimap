import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { SandboxFolders } from '@src/main/ports/sandbox-folders'
import type { SandboxGit } from '@src/main/ports/sandbox-git'
import {
  createSandboxDeletion,
  createSandboxes,
  createSandboxGuard,
  createSandboxKeeping,
  createSandboxListing,
  createSandboxWorkOf,
  createSandboxWorkers,
  type SandboxChangesOf,
  type WorkerParts
} from '@src/main/sandbox'
import { setupContext } from '@src/main/setup'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import type { AttachId, ListedAgent } from '@src/shared/claude/claude-cli'
import { pathPlatformFor } from '@src/shared/path-containment'
import type { SandboxChangesReply } from '@src/shared/sandbox/changes'
import { sandboxMarkerText } from '@src/shared/sandbox/marker'
import { FAKE_COMMIT, fakeSandboxGit } from '@tests/fakes/sandbox-git'
import { sid } from '@tests/fakes/session-id'

// Gemeinsamer Aufbau für das Löschen und Behalten von Sandboxes: echte Ordner in einem Temp-Ordner, Sessions als Attrappen.

export const NOW = 1_800_000_000_000

export async function tempPlace() {
  const temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-delete-')))
  const root = absolutePath(join(temp, 'userData', 'Sandboxes'))
  return { temp, root, clean: () => rm(temp, { recursive: true, force: true, maxRetries: 3 }) }
}

/** Eine Session, wie die Liste eines Anbieters sie nennt: hier eine im Hintergrund mit Prozess. */
export function agent(cwd: unknown, changes: Partial<ListedAgent> = {}): ListedAgent {
  const attachId = 'aaaa1111' as AttachId
  const listed = { sessionId: sid('s1'), attachId, cwd, name: null, startedAt: NOW, pid: 4711, kind: 'background' }
  return { ...listed, status: 'busy', state: 'working', waitingFor: undefined, ...changes }
}

export const changed = (files: number): SandboxChangesReply => ({
  commits: 0,
  stashes: 0,
  drafts: 0,
  files,
  worktrees: 0,
  total: files
})

/** Was in der Sandbox arbeitet; jede Angabe lässt sich im Fall ändern. */
function fakeWork() {
  const work = {
    agents: [] as ListedAgent[],
    unreadable: false,
    /** Wie oft die Anbieter gefragt wurden. */
    asked: 0,
    elsewhere: false,
    open: false,
    /** Was dort neben den gelisteten Sessions läuft, wie die Rückfrage beim Beenden es zählt. */
    running: { sessions: 0, terminals: 0 },
    /** Freie Chats darin, die beim Beenden ohne Rückfrage zugehen. */
    idle: false,
    started: new Set<unknown>(),
    /** Ob das Beenden wirkt. */
    ends: true,
    stopped: [] as SessionId[],
    onEnd: async () => {},
    /** Was die Zählung der Änderungen sagt. */
    changes: (async () => changed(0)) as SandboxChangesOf
  }
  const parts: Pick<WorkerParts, 'listings' | 'heldElsewhere' | 'own'> = {
    listings: () => [async () => [], async () => (work.asked++, work.unreadable ? undefined : work.agents)],
    heldElsewhere: async () => work.elsewhere,
    own: {
      started: ({ attachId }) => work.started.has(attachId),
      open: () => work.open || work.idle,
      running: async () => work.running,
      closeIdle: async () => void (work.idle = false),
      async end() {
        await work.onEnd()
        if (work.ends) work.open = false
        return work.ends
      },
      async stop(sessionId) {
        work.stopped.push(sessionId)
        if (work.ends) work.agents = work.agents.filter((one) => one.sessionId !== sessionId)
        return work.ends
      }
    }
  }
  return { work, parts }
}

export function deletionIn(
  root: AbsolutePath,
  changes: {
    folders?: Partial<SandboxFolders>
    git?: SandboxGit
    /** Wie die Markierung sich beim Löschen schreiben lässt. */
    files?: Partial<Pick<EnvironmentFiles, 'update'>>
  } = {}
) {
  const log = { error: vi.fn() }
  const folders = { ...sandboxFolders(undefined, async () => {}), ...changes.folders }
  const git = { ...fakeSandboxGit(), ...changes.git }
  const place = { root, profile: 'profil' }
  const appFiles = {
    file: (...parts: string[]) => absolutePath(join(root, '..', ...parts)),
    info: () => ({ version: '1' })
  }
  let next = 0
  let lastId = ''
  const newId = () => (lastId = `abc23${'abcdefgh'.charAt(next++)}`)
  const sandboxes = createSandboxes({
    files: environmentFiles,
    folders,
    git,
    place,
    setup: () => setupContext(environmentFiles, appFiles),
    setupAllowed: () => true,
    log,
    now: () => NOW,
    newId
  })
  const { work, parts } = fakeWork()
  const platform = pathPlatformFor(process.platform)
  const workers = createSandboxWorkers({ platform, resolve: folders.resolve, ...parts })
  const forget = vi.fn(async (_to?: readonly AbsolutePath[]) => true)
  const planData = vi.fn(async (_folders: readonly AbsolutePath[]) => forget)
  const guard = createSandboxGuard({ files: environmentFiles, folders, place, markerOf: sandboxes.markerOf, workers })
  const workOf = createSandboxWorkOf({ guard, workers })
  const deletion = createSandboxDeletion({
    files: { ...environmentFiles, ...changes.files },
    folders,
    place,
    guard,
    workers,
    changesOf: (...given) => work.changes(...given),
    planData,
    log,
    now: () => NOW + 1
  })
  const chooseFolder = vi.fn(async (_page: unknown): Promise<string | null> => null)
  const remember = vi.fn((_path: string, _openedAt: number): { value: true } | { reason: 'io' } => ({ value: true }))
  const keeping = createSandboxKeeping({
    files: environmentFiles,
    folders,
    git,
    guard,
    planData,
    recents: { remember },
    dialog: { chooseFolder },
    platform,
    log,
    now: () => NOW + 2,
    newToken: () => 'probe'
  })
  /** Eine Sandbox mit einem Worktree daneben; `created` legt sie mit Einrichtung an, das dauert Sekunden. */
  async function sandbox({ created = false } = {}) {
    const made = created ? await sandboxes.create() : { path: await marked(join(root, `sandbox-${newId()}`), lastId) }
    if ('reason' in made) throw new Error(made.reason)
    const worktree = join(`${made.path}.worktrees`, 'ast')
    await mkdir(worktree, { recursive: true })
    await writeFile(join(worktree, 'w.txt'), 'w')
    return made.path
  }
  const all = createSandboxListing({ folders, place, guard })
  return {
    ...deletion,
    all,
    guard,
    workers,
    workOf,
    keeping,
    chooseFolder,
    remember,
    git,
    sandbox,
    sandboxes,
    work,
    log,
    planData,
    forget
  }
}

/** Ein Ordner mit Markierung, ohne die Einrichtung einer echten Sandbox. */
export async function marked(folder: string, id: string, profile = 'profil') {
  await mkdir(join(folder, '.minimap'), { recursive: true })
  const text = sandboxMarkerText({ id, createdAt: NOW, profile, firstCommit: FAKE_COMMIT })
  await writeFile(join(folder, '.minimap', 'sandbox.json'), text)
  await writeFile(join(folder, 'inhalt.txt'), 'x')
  return absolutePath(folder)
}

export const never = () => new AbortController().signal

/** Jeder Eintrag darunter mit Inhalt, um „unverändert“ zu prüfen; Verweisen folgt es nicht. */
export async function snapshot(folder: string): Promise<Record<string, string>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const pairs = entries.map(async (entry) => {
    const path = join(entry.parentPath, entry.name)
    return [path, entry.isFile() ? await readFile(path, 'utf8') : ''] as const
  })
  return Object.fromEntries(await Promise.all(pairs))
}

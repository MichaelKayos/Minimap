/**
 * Sandbox-Projekte anlegen und erkennen (ADR 0048). Eine Sandbox entsteht in `.anlegen-<Kennung>` und bekommt erst
 * fertig ihren Namen: Einrichtung, Repository mit einem Commit, Markierung, Umbenennen. Scheitert ein Schritt, geht nur
 * dieser Ordner wieder weg.
 */
import { randomBytes } from 'node:crypto'
import { basename, dirname } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { messages } from '../../shared/i18n/current'
import {
  SANDBOX_ID_LENGTH,
  sandboxFolderName,
  sandboxIdFrom,
  sandboxIdOf,
  stagingFolderName
} from '../../shared/sandbox/folder-name'
import {
  parseSandboxMarker,
  SANDBOX_MARKER_PATH,
  sandboxMarkerText,
  type SandboxMarker
} from '../../shared/sandbox/marker'
import { sandboxFailureOf, type SandboxFailure } from '../../shared/sandbox/model'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { SandboxFolders } from '../ports/sandbox-folders'
import type { SandboxGit } from '../ports/sandbox-git'
import { runSetup, type SetupContext } from '../setup'
import { folderIn } from './folder-in'
import type { SandboxPlace } from './place'

interface SandboxParts {
  files: EnvironmentFiles
  folders: SandboxFolders
  git: SandboxGit
  place: SandboxPlace
  /** Je Anlegen neu gefragt: Die Sprache kann wechseln. */
  setup: () => SetupContext
  /** Ob die Richtlinie Schreiben durch die Einrichtung in diesem Ordner zulässt. */
  setupAllowed: (root: string) => boolean
  log: Pick<Logger, 'error'>
  /** Hört jede Kennung, bevor ihr Ordner entsteht: Das Aufräumen lässt sie in Ruhe. */
  creating?: (id: string) => void
  now?: () => number
  newId?: () => string
}

type Refusal = { reason: SandboxFailure; detail?: string }

/** So oft zieht das Anlegen eine neue Kennung, wenn der Name schon vergeben ist. */
const ID_TRIES = 5

export function createSandboxes({
  files,
  folders,
  git,
  place,
  setup,
  setupAllowed,
  log,
  creating,
  now = Date.now,
  newId = () => sandboxIdFrom(randomBytes(SANDBOX_ID_LENGTH))
}: SandboxParts) {
  /** Einrichtung, Repository und Markierung in einem neuen leeren Ordner. */
  async function fill(folder: AbsolutePath, id: string): Promise<Refusal | undefined> {
    const done = await runSetup(files, folder, undefined, setup())
    if (done.kind === 'failed')
      return { reason: sandboxFailureOf(done.fileReason), detail: `${done.path}: ${done.fileReason ?? done.reason}` }
    if (done.kind !== 'done') return { reason: 'failed', detail: `Einrichtung: ${done.kind}` }
    const commit = await git.firstCommit(folder, {
      message: messages().sandbox.firstCommit,
      excluded: [SANDBOX_MARKER_PATH]
    })
    if ('reason' in commit) return { ...commit, reason: commit.reason === 'missing' ? 'no-git' : commit.reason }
    const marker = { id, createdAt: now(), profile: place.profile, firstCommit: commit.hash }
    const written = await files.createExclusive(folder, SANDBOX_MARKER_PATH, sandboxMarkerText(marker))
    if ('reason' in written)
      return { reason: sandboxFailureOf(written.reason), detail: `${SANDBOX_MARKER_PATH}: ${written.reason}` }
    return undefined
  }

  /** Ein Versuch mit dieser Kennung; `taken`: Einer der Namen ist schon vergeben. */
  async function attempt(root: AbsolutePath, id: string): Promise<{ path: AbsolutePath } | Refusal | 'taken'> {
    const name = sandboxFolderName(id)
    if (await folders.has(folderIn(root, name))) return 'taken'
    const staging = await folders.create(root, stagingFolderName(id))
    if ('reason' in staging)
      return staging.reason === 'exists' ? 'taken' : { reason: sandboxFailureOf(staging.reason), detail: 'Ordner' }
    try {
      // Ein Ordner darin mit dem fertigen Namen: Die Einrichtung schreibt ihn als Projektnamen in die Vorlagen.
      const inner = await folders.create(staging.path, name)
      if ('reason' in inner) return { reason: sandboxFailureOf(inner.reason), detail: 'Ordner' }
      const refused = await fill(inner.path, id)
      if (refused) return refused
      const moved = await folders.move(inner.path, root, name)
      if (!('reason' in moved)) return moved
      return moved.reason === 'exists' ? 'taken' : { reason: sandboxFailureOf(moved.reason), detail: 'Umbenennen' }
    } finally {
      const removed = await folders.remove(staging.path)
      if (removed !== 'removed') log.error('sandbox.create', new Error(`${staging.path}: ${removed.reason}`))
    }
  }

  async function build(): Promise<{ path: AbsolutePath } | Refusal> {
    // Git zuerst: Ohne Git lehnt auch die Richtlinie ab, und dann stünde der falsche Grund da.
    if (!(await git.ready())) return { reason: 'no-git' }
    if (!setupAllowed(place.root)) return { reason: 'denied', detail: 'Richtlinie' }
    const root = await folders.ensure(place.root)
    if ('reason' in root) return { reason: sandboxFailureOf(root.reason), detail: place.root }
    for (let tries = 0; tries < ID_TRIES; tries++) {
      const id = newId()
      creating?.(id)
      const result = await attempt(root.path, id)
      if (result !== 'taken') return result
    }
    return { reason: 'failed', detail: 'Keine freie Kennung' }
  }

  return {
    /** Legt eine Sandbox an; ihr Pfad oder der Grund. Mehrere zugleich gehen. */
    async create(): Promise<{ path: AbsolutePath } | { reason: SandboxFailure }> {
      const result = await build().catch((error: unknown): Refusal => ({ reason: 'failed', detail: String(error) }))
      if (!('reason' in result)) return result
      log.error('sandbox.create', new Error(`${result.reason} ${result.detail ?? ''}`.trim()))
      return { reason: result.reason }
    },

    /**
     * Die Markierung des Ordners, wenn er eine Sandbox dieses Profils ist: direkt im Sandbox-Ordner, mit passendem
     * Namen und gültiger Markierung. `path` ohne Verweise.
     */
    async markerOf(path: AbsolutePath): Promise<SandboxMarker | undefined> {
      const id = sandboxIdOf(basename(path))
      if (id === undefined || dirname(path) !== (await folders.resolve(place.root))) return undefined
      const read = await files.readText(path, SANDBOX_MARKER_PATH)
      const marker = 'reason' in read ? undefined : parseSandboxMarker(read.text)
      return marker?.id === id && marker.profile === place.profile ? marker : undefined
    }
  }
}

export type Sandboxes = ReturnType<typeof createSandboxes>

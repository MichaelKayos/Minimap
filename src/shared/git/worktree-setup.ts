/**
 * Die Befehle, die einen neuen Worktree vorbereiten (worktree-management/06,
 * Spec Q21): aus `.minimap/worktree.json` des Worktrees, je Betriebssystem,
 * sonst die Installation passend zur Lockdatei, sonst keine. Abhängigkeiten
 * werden neu installiert, nie mit dem Hauptordner verlinkt.
 *
 * Format von `.minimap/worktree.json` (beschrieben in `docs/agents/issue-tracker.md`):
 *
 * ```json
 * { "setup": { "windows": ["npm ci", "copy .env.example .env"], "posix": ["npm ci"] } }
 * ```
 *
 * Je System eine Liste von Befehlen oder ein einzelner Befehl. Steht ein System
 * darin, gelten genau seine Befehle, auch eine leere Liste (keine Vorbereitung);
 * fehlt es, entscheidet die Lockdatei. Ungültige Teile gelten als nicht gesetzt.
 */
import * as v from 'valibot'
import { orUndefined } from '../util/lenient'
import { sameList } from '../util/same-list'

/** Wo die Datei im Worktree liegt. */
export const WORKTREE_CONFIG = '.minimap/worktree.json'

/**
 * So lange darf ein einzelner Befehl der Vorbereitung laufen, mehrere zusammen also länger; eine Installation großer
 * Repos braucht Minuten.
 */
export const SETUP_TIMEOUT_MS = 20 * 60_000

/** Welche Befehle gelten: `windows` unter Windows, `posix` unter macOS und Linux. */
export type SetupSystem = 'windows' | 'posix'

const commands = v.pipe(
  v.union([v.string(), v.array(v.string())]),
  v.transform((value) => (typeof value === 'string' ? [value] : value).map((line) => line.trim())),
  v.check((lines) => lines.every((line) => line !== ''))
)

const configSchema = v.object({
  setup: orUndefined(
    v.object({
      windows: orUndefined(commands),
      posix: orUndefined(commands)
    })
  )
})

/**
 * Die Befehle aus `.minimap/worktree.json` für `system`; `undefined`, wenn die
 * Datei fehlt, kein JSON ist oder für dieses System nichts nennt.
 */
export function configuredSetup(text: string | undefined, system: SetupSystem): string[] | undefined {
  if (text === undefined) return undefined
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return undefined
  }
  const parsed = v.safeParse(configSchema, json)
  return parsed.success ? parsed.output.setup?.[system] : undefined
}

/**
 * Lockdateien und ihre Installation, je Ökosystem die erste vorhandene. Die
 * Reihenfolge innerhalb einer Gruppe zählt: Liegen mehrere JS-Lockdateien
 * nebeneinander, gewinnt die erste.
 */
const LOCKFILES: readonly (readonly { file: string; command: string }[])[] = [
  [
    { file: 'bun.lock', command: 'bun install' },
    { file: 'bun.lockb', command: 'bun install' },
    { file: 'pnpm-lock.yaml', command: 'pnpm install' },
    { file: 'yarn.lock', command: 'yarn' },
    { file: 'package-lock.json', command: 'npm ci' },
    { file: 'npm-shrinkwrap.json', command: 'npm ci' }
  ],
  [
    { file: 'uv.lock', command: 'uv sync' },
    { file: 'poetry.lock', command: 'poetry install' },
    { file: 'Pipfile.lock', command: 'pipenv sync' }
  ],
  [{ file: 'Gemfile.lock', command: 'bundle install' }],
  [{ file: 'composer.lock', command: 'composer install' }]
]

/** Die Namen aller Lockdateien, nach denen Minimap im Worktree sieht. */
export const lockfileNames = (): string[] => LOCKFILES.flat().map(({ file }) => file)

/** Je Ökosystem die erste vorhandene Lockdatei mit ihrer Installation (`present`: Namen im Wurzelordner). */
function foundLockfiles(present: readonly string[]): { file: string; command: string }[] {
  return LOCKFILES.flatMap((group) => {
    const found = group.find(({ file }) => present.includes(file))
    return found ? [found] : []
  })
}

/** Die Installation zu den vorhandenen Lockdateien. */
const lockfileSetup = (present: readonly string[]): string[] => foundLockfiles(present).map(({ command }) => command)

/** Woher die Befehle kommen: aus der Datei oder aus der Lockdatei. */
export interface SetupPlan {
  source: 'config' | 'lockfile'
  commands: string[]
}

/**
 * Hat der Nutzer genau diese Befehle zugelassen (Q34)? Nur dieselbe Liste in
 * derselben Reihenfolge; ändert sich ein Befehl, fragt Minimap neu.
 */
export const sameCommands: (approved: readonly string[] | undefined, commands: readonly string[]) => boolean = sameList

/** Die Vorbereitung; `undefined`: kein Schritt „Worktree wird vorbereitet“. */
export function setupPlan(
  config: string | undefined,
  lockfiles: readonly string[],
  system: SetupSystem
): SetupPlan | undefined {
  const configured = configuredSetup(config, system)
  if (configured !== undefined) return configured.length > 0 ? { source: 'config', commands: configured } : undefined
  const installs = lockfileSetup(lockfiles)
  return installs.length > 0 ? { source: 'lockfile', commands: installs } : undefined
}

/**
 * Woher ein Befehl der Vorbereitung kommt, für die Rückfrage (Q34,
 * worktree-management/19): die Datei, bei einer Lockdatei mit ihrer Installation.
 */
export interface SetupOrigin {
  file: string
  command?: string | undefined
}

/** Woher die Befehle von `plan` kommen: `.minimap/worktree.json` oder je Befehl seine Lockdatei (`present`). */
export function setupOrigins(plan: SetupPlan, present: readonly string[]): SetupOrigin[] {
  return plan.source === 'config' ? [{ file: WORKTREE_CONFIG }] : foundLockfiles(present)
}

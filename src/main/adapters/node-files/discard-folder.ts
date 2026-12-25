/**
 * Einen Ordner samt Inhalt löschen, ohne einem Verweis zu folgen (ADR 0048). Nicht `rm`: Es lässt sich nicht
 * abbrechen, und was zuletzt gehen soll, kann es nicht sagen.
 */
import { chmod, lstat, readdir, rmdir, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { platform } from '../platform'
import { codeOf } from './write'

const isWindows = platform.id === 'win32'

/** So meldet Windows, was etwa ein Virenscanner noch offen hält. */
export const HELD: ReadonlySet<string> = new Set(['EBUSY', 'EPERM', 'EACCES'])
export const HELD_PAUSE_MS = 100
const TRIES = 5
/** So viele Dateien eines Ordners gehen zugleich. */
const AT_ONCE = 16

const REASONS: Partial<Record<string, 'exists' | 'denied' | 'locked' | 'no-space'>> = {
  EEXIST: 'exists',
  ENOTEMPTY: 'exists',
  EACCES: 'denied',
  EPERM: 'denied',
  EROFS: 'denied',
  EBUSY: 'locked',
  ENOSPC: 'no-space',
  EDQUOT: 'no-space'
}

/** Der Grund zu einem Fehler von `node:fs`. */
export const refused = (error: unknown) => ({ reason: REASONS[codeOf(error) ?? ''] ?? ('failed' as const) })

export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

type Outcome = 'removed' | 'stopped' | ReturnType<typeof refused>

/** Die Schritte, die ein Test nachstellt. */
interface Steps {
  unlink(path: string): Promise<void>
  rmdir(path: string): Promise<void>
  wait(ms: number): Promise<void>
  mounted(path: string): Promise<boolean>
}

/**
 * Ob an dem Ordner ein anderes Laufwerk hängt. `lstat` nennt unter Windows auch einen solchen Einhängepunkt einen
 * Ordner; erst `stat` geht hinein und kommt dann woanders an.
 */
export async function mounted(path: string, device: bigint): Promise<boolean> {
  const [itself, inside] = await Promise.all([lstat(path, { bigint: true }), stat(path, { bigint: true })])
  return itself.dev !== device || inside.dev !== itself.dev || inside.ino !== itself.ino
}

/** Der schlechteste Ausgang zählt; ein Abbruch schlägt jeden Grund. */
const worse = (a: Outcome, b: Outcome): Outcome => (a === 'stopped' || b === 'removed' ? a : b)

export async function discardFolder(
  folder: string,
  { signal, keepLast }: { signal: AbortSignal; keepLast?: string },
  changed: Partial<Steps> = {}
): Promise<Outcome> {
  let device = 0n
  const steps: Steps = { unlink, rmdir, wait: pause, mounted: (path) => mounted(path, device), ...changed }

  async function gone(path: string, step: (path: string) => Promise<void>): Promise<Outcome> {
    for (let attempt = 1; ; attempt++) {
      if (signal.aborted) return 'stopped'
      try {
        await step(path)
        return 'removed'
      } catch (error) {
        const code = codeOf(error) ?? ''
        if (code === 'ENOENT') return 'removed'
        if (attempt >= TRIES || !HELD.has(code)) return refused(error)
        await steps.wait(HELD_PAUSE_MS)
      }
    }
  }

  /** Alles im Ordner; `last` ist der Weg zu dem Eintrag, der erst geht, wenn alles andere weg ist. */
  async function emptied(path: string, [last, ...rest]: readonly string[]): Promise<Outcome> {
    const found = (await readdir(path, { withFileTypes: true })).filter(({ name }) => name !== last)
    const outcomes: Outcome[] = []
    const files = found.filter((one) => !one.isDirectory())
    for (let index = 0; index < files.length; index += AT_ONCE) {
      const some = files.slice(index, index + AT_ONCE)
      outcomes.push(...(await Promise.all(some.map(({ name }) => entry(join(path, name), [])))))
    }
    // Ordner nacheinander: So bleibt die Zahl offener Griffe auch bei tiefen Bäumen klein.
    for (const { name } of found.filter((one) => one.isDirectory())) outcomes.push(await entry(join(path, name), []))
    const outcome = outcomes.reduce(worse, 'removed')
    return outcome === 'removed' && last !== undefined ? entry(join(path, last), rest) : outcome
  }

  async function entry(path: string, last: readonly string[]): Promise<Outcome> {
    if (signal.aborted) return 'stopped'
    try {
      const found = await lstat(path)
      // Eine Junction meldet `lstat` als Verweis; `unlink` entfernt sie selbst, nie ihr Ziel.
      if (!found.isDirectory()) return await gone(path, steps.unlink)
      if (await steps.mounted(path)) return { reason: 'failed' }
      // Ein Ordner ohne eigene Rechte lässt sich unter macOS und Linux sonst nicht leeren.
      if (!isWindows && (found.mode & 0o700) !== 0o700) await chmod(path, 0o700)
      const inside = await emptied(path, last)
      return inside === 'removed' ? await gone(path, steps.rmdir) : inside
    } catch (error) {
      return codeOf(error) === 'ENOENT' ? 'removed' : refused(error)
    }
  }

  try {
    device = (await lstat(folder, { bigint: true })).dev
  } catch (error) {
    return codeOf(error) === 'ENOENT' ? 'removed' : refused(error)
  }
  return entry(folder, keepLast?.split('/') ?? [])
}

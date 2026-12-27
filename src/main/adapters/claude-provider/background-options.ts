/**
 * Die gespeicherten Startoptionen einer Hintergrund-Session (`jobs/<id>/state.json`): Ließe sie sich mit einer Antwort
 * fortsetzen (agent-inbox/62)? Fragen darf nur, wer die Session als Lauf des Autopiloten kennt; ihre Form entscheidet
 * nichts. Claude übernimmt die Optionen beim Fortsetzen selbst und unverändert, Minimap verlangt und ergänzt keine.
 * Geprüft wird nur, dass der Datensatz zu dieser Session gehört und dass sie ohne Nutzer nie mit „Alles erlauben“ läuft.
 */
import { lstat, open, realpath } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import * as v from 'valibot'
import type { Refused } from '../../../shared/file-problem'
import type { SessionRefusal } from '../../../shared/cli-calls/types'
import { parsedJson } from '../../../shared/workflow/repo-config'

const maxJobBytes = 64 * 1024
const jobSchema = v.object({
  backend: v.literal('daemon'),
  cwd: v.string(),
  sessionId: v.string(),
  resumeSessionId: v.optional(v.string()),
  state: v.string(),
  pid: v.optional(v.unknown()),
  status: v.optional(v.unknown()),
  respawnFlags: v.array(v.string()),
  providerEnv: v.optional(v.strictObject({ CLAUDE_BG_SESSION_CREDENTIAL: v.optional(v.unknown()) }))
})
type Job = v.InferOutput<typeof jobSchema>
const BYPASS = 'bypassPermissions'
const settingsSchema = v.object({ permissions: v.object({ defaultMode: v.string() }) })

/** Der Wert der Option `name`, als `name wert` oder `name=wert`; steht sie mehrmals da, zählt der letzte. */
function optionOf(flags: readonly string[], name: string): string | undefined {
  const at = flags.findLastIndex((flag) => flag === name || flag.startsWith(name + '='))
  const flag = flags[at]
  return flag === name ? flags[at + 1] : flag?.slice(name.length + 1)
}

/** Der Modus aus den Optionen, auch aus dem JSON von `--settings`; `undefined`: Es gilt die Vorgabe des Nutzers. */
function savedMode(flags: readonly string[]): string | undefined {
  if (flags.includes('--dangerously-skip-permissions')) return BYPASS
  const settings = v.safeParse(settingsSchema, parsedJson(optionOf(flags, '--settings') ?? ''))
  return (
    optionOf(flags, '--permission-mode') ?? (settings.success ? settings.output.permissions.defaultMode : undefined)
  )
}

/** Eine fertige Session bleibt nach `claude stop` bei `done`, jede andere wird `stopped`; beide ohne Prozess. */
const isStopped = ({ state, pid, status }: Job): boolean =>
  (state === 'stopped' || state === 'done') && pid === undefined && status === undefined

async function readBackgroundJob(configDir: string, attachId: string) {
  const path = join(await realpath(configDir), 'jobs', attachId, 'state.json')
  if ((await realpath(path)) !== path) return undefined
  const info = await lstat(path)
  if (!info.isFile() || info.size >= maxJobBytes) return undefined
  const file = await open(path, 'r')
  try {
    const current = await file.stat()
    if (current.dev !== info.dev || current.ino !== info.ino || !current.isFile()) return undefined
    const buffer = Buffer.alloc(maxJobBytes)
    const { bytesRead } = await file.read(buffer)
    if (bytesRead >= maxJobBytes) return undefined
    const job = v.safeParse(jobSchema, parsedJson(buffer.toString('utf8', 0, bytesRead)))
    return job.success ? job.output : undefined
  } finally {
    await file.close()
  }
}

/** Welche Session gefragt ist. */
export interface BackgroundJob {
  attachId: string
  sessionId: string
  cwd: string
}
/** `stopped`: Auch der Datensatz nennt sie angehalten. */
export type SavedOptions = { value: { stopped: boolean } } | Refused<SessionRefusal>

const unreadable = { reason: 'session-options-unreadable' } as const

/** `defaultMode`: der Modus aus den Einstellungen des Nutzers, gefragt nur ohne gespeicherten. */
export async function savedBackgroundOptions(
  configDir: string,
  { attachId, sessionId, cwd }: BackgroundJob,
  defaultMode: () => Promise<string | undefined>
): Promise<SavedOptions> {
  if (!/^[\da-f]{8}$/i.test(attachId) || !isAbsolute(cwd)) return unreadable
  try {
    const job = await readBackgroundJob(configDir, attachId)
    const own =
      job !== undefined &&
      job.sessionId === sessionId &&
      (job.resumeSessionId === undefined || job.resumeSessionId === sessionId) &&
      isAbsolute(job.cwd) &&
      (await realpath(job.cwd)) === (await realpath(cwd))
    if (!own) return unreadable
    const mode = savedMode(job.respawnFlags) ?? (await defaultMode())
    return mode === BYPASS ? { reason: 'session-bypass' } : { value: { stopped: isStopped(job) } }
  } catch {
    // Das Dateiformat der CLI ist nicht stabil. Fehlende oder unbekannte Daten sperren die Fortsetzung.
    return unreadable
  }
}

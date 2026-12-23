import { lstat, open, realpath } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import * as v from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { CLAUDE_RESPAWN_FLAGS } from '../../../shared/cli-calls/claude-runs'

const maxJobBytes = 64 * 1024
const jobSchema = v.object({
  backend: v.literal('daemon'),
  cwd: v.string(),
  sessionId: v.string(),
  resumeSessionId: v.optional(v.string()),
  state: v.literal('stopped'),
  respawnFlags: v.array(v.string()),
  providerEnv: v.optional(v.strictObject({ CLAUDE_BG_SESSION_CREDENTIAL: v.optional(v.unknown()) }))
})
const settingsSchema = v.strictObject({ disableAllHooks: v.literal(true) })
// Die erlaubten Flags stehen im Aufrufkatalog (cli-aufrufe/03); ein fremdes sperrt die Antwort.
const switches: readonly string[] = CLAUDE_RESPAWN_FLAGS.switches
const options: readonly string[] = CLAUDE_RESPAWN_FLAGS.options

function parseFlags(args: readonly string[]): Map<string, string | true> | undefined {
  const values = new Map<string, string | true>()
  for (let index = 0; index < args.length; index++) {
    const flag = args[index]
    if (!flag || values.has(flag)) return undefined
    if (switches.includes(flag)) {
      values.set(flag, true)
      continue
    }
    const value = args[++index]
    if (!options.includes(flag) || value === undefined || value.startsWith('--')) return undefined
    values.set(flag, value)
  }
  return values
}

/** `modes`: die Modi des wirksamen Aufrufs (`respawnModes`); die Isolation bleibt fest, gleich welche Abweichung. */
function verifiedFlags(args: readonly string[], modes: readonly string[]): boolean {
  const values = parseFlags(args)
  if (!values) return false
  const settings = values.get('--settings')
  const mode = values.get('--permission-mode')
  const prompts = values.get('--permission-prompts')
  return (
    values.get('--setting-sources') === '' &&
    values.get('--strict-mcp-config') === true &&
    typeof mode === 'string' &&
    modes.includes(mode) &&
    (prompts === undefined || prompts === 'none') &&
    typeof settings === 'string' &&
    v.is(settingsSchema, parsedJson(settings))
  )
}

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

/**
 * Nur der lokale Datensatz dieses angehaltenen Jobs kann seine Startoptionen belegen. `modes`: die Modi, die der
 * wirksame Aufruf erlaubt (`respawnModes`, cli-aufrufe/29, Q28).
 */
export async function savedBackgroundOptions(
  configDir: string,
  attachId: string,
  sessionId: string,
  cwd: string,
  modes: readonly string[]
): Promise<boolean> {
  if (!/^[\da-f]{8}$/i.test(attachId) || !isAbsolute(cwd)) return false
  try {
    const job = await readBackgroundJob(configDir, attachId)
    return (
      job !== undefined &&
      job.sessionId === sessionId &&
      (job.resumeSessionId === undefined || job.resumeSessionId === sessionId) &&
      isAbsolute(job.cwd) &&
      (await realpath(job.cwd)) === (await realpath(cwd)) &&
      verifiedFlags(job.respawnFlags, modes)
    )
  } catch {
    // Das Dateiformat der CLI ist nicht stabil. Fehlende oder unbekannte Daten sperren die Fortsetzung.
    return false
  }
}

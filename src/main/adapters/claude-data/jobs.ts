/**
 * Teil von ClaudeData: die Datensätze der Jobs von `claude --bg`
 * (`jobs/<kurze ID>/state.json`), wie die Windows-CLI sie ablegt. Andere
 * CLI-Versionen und nicht lesbare Daten geben `undefined`: Dann gilt
 * `claude agents`.
 */
import { open } from 'node:fs/promises'
import { isAbsolute, join, relative } from 'node:path'
import { attachIdFrom } from '../../../shared/claude/claude-cli'
import type { AttachId } from '../../ports/claude-cli'
import { type SessionId, sessionIdFrom } from '../../../shared/brands'

interface JobState {
  sessionId?: unknown
  cwd?: unknown
  createdAt?: unknown
  state?: unknown
}

/** Ein Job trägt eine kurze ID aus acht Hex-Ziffern, den Anfang der vollen. */
const isJobId = (value: string): boolean => /^[\da-f]{8}$/i.test(value)

async function readJob(claudeDir: string, attachId: string): Promise<JobState | undefined> {
  if (!isJobId(attachId)) return
  try {
    const file = await open(join(claudeDir, 'jobs', attachId, 'state.json'), 'r')
    try {
      const buffer = Buffer.alloc(64 * 1024)
      const { bytesRead } = await file.read(buffer)
      if (bytesRead === buffer.length) return
      const job: unknown = JSON.parse(buffer.toString('utf8', 0, bytesRead))
      return typeof job === 'object' && job !== null ? job : undefined
    } finally {
      await file.close()
    }
  } catch {
    return undefined
  }
}

const isLive = (job: JobState): boolean => job.state === 'working' || job.state === 'idle'

/** Die Windows-CLI hinterlegt die volle ID im Datensatz des soeben gestarteten Jobs. */
export async function startedSessionId(
  claudeDir: string,
  attachId: string,
  cwd: string,
  launchedAt: number
): Promise<SessionId | undefined> {
  const job = await readJob(claudeDir, attachId)
  if (!job) return
  const { sessionId, cwd: directory, createdAt } = job
  if (typeof sessionId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) return
  if (sessionId.slice(0, 8).toLowerCase() !== attachId.toLowerCase()) return
  if (typeof directory !== 'string' || !isAbsolute(directory) || relative(cwd, directory) !== '') return
  const created = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN
  if (!(created >= launchedAt && created <= Date.now())) return
  return isLive(job) ? sessionIdFrom(sessionId) : undefined
}

/**
 * Die kurze ID einer frisch gestarteten Session aus ihrem Job, solange
 * `claude agents` sie noch nicht nennt. Ein neuer Job trägt den Anfang der
 * vollen ID als kurze ID.
 */
export async function liveJobAttachId(claudeDir: string, sessionId: SessionId): Promise<AttachId | undefined> {
  const attachId = sessionId.slice(0, 8)
  if (!isJobId(attachId)) return
  const job = await readJob(claudeDir, attachId)
  if (!job || typeof job.sessionId !== 'string' || job.sessionId.toLowerCase() !== sessionId.toLowerCase()) return
  return isLive(job) ? attachIdFrom(attachId) : undefined
}

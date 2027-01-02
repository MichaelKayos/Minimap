/** Ein bereits gestarteter Lauf braucht neben dem Verlauf den Beleg im Profil (sessions/109).
 * Nur bei geschlossener App einsetzen, damit der echte Schreiber seine anderen Einträge behält. */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export async function registerAutopilotRun(
  runsFile,
  environment,
  { sessionId: id, worktree: cwd, ticket, start },
  attachId
) {
  const file = join(dirname(runsFile), 'session-register.json')
  const saved = await readFile(file, 'utf8').then(JSON.parse, (error) => {
    if (error.code !== 'ENOENT') throw error
    return { format: 1, byEnvironment: {} }
  })
  const groups = saved.byEnvironment
  const rows = groups[environment] ?? []
  const record = {
    id,
    kind: 'terminal',
    backend: { provider: 'claude', handles: [id], attachId },
    place: { environment, cwd, ...(environment !== cwd && { worktree: cwd }) },
    origin: { source: 'app', automatic: true, starter: 'autopilot', starterRef: ticket },
    own: true,
    title: '',
    createdAt: start,
    updatedAt: start,
    seq: 1,
    holder: 'external',
    lifecycle: 'live',
    activity: 'running',
    source: 'provider-poll',
    fence: 0,
    writer: null,
    observers: []
  }
  groups[environment] = [...rows.filter((row) => !row.backend.handles.includes(id)), record]
  await writeFile(file, JSON.stringify(saved))
}

/** Wie beim Anlegen nur bei geschlossener App. Andere Starts im Profil bleiben erhalten. */
export async function removeAutopilotRun(runsFile, environment, sessionId) {
  const file = join(dirname(runsFile), 'session-register.json')
  const saved = JSON.parse(await readFile(file, 'utf8'))
  const rows = saved.byEnvironment[environment]
  if (!rows) return
  saved.byEnvironment[environment] = rows.filter((row) => !row.backend.handles.includes(sessionId))
  await writeFile(file, JSON.stringify(saved))
}

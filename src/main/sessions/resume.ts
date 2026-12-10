/**
 * Baustein „Fortsetzen“: führt eine Session weiter, die nirgends läuft. Die App
 * wählt den Befehl selbst und macht nie eine Kopie. Danach läuft die Session im
 * Hintergrund und wird angehängt wie jede andere.
 *
 * - Im Hintergrund gestoppt: `claude attach <kurze ID>` weckt sie. Läuft sie
 *   doch in einem Terminal, lehnt der Befehl ab.
 * - Sonst: `claude --bg --resume <ID>`, dann Anhängen. Nicht `claude --resume`
 *   im eigenen Terminal: Dann endete die Session mit dem Fenster, und eine
 *   woanders laufende bekäme einen zweiten Schreiber.
 *
 * Nach `claude --bg --resume` ist die Session gelistet, ihr Prozess startet aber
 * erst Sekunden später (unter Windows gemessen 7 bis 9 s), zunächst unter einer
 * vorläufigen Session-ID. Ein `attach` davor zeigte ein Bild ohne laufende
 * Session, dann deren Start: Das Fortsetzen gilt darum erst, wenn ihr Prozess
 * unter ihrer ID läuft (`untilRunning`).
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ResumeSessionResult } from '../../shared/session'
import { messages } from '../../shared/i18n/current'
import { Failed, failureOf } from '../../shared/failure'
import { isFolder } from '../environment'
import type { AttachId, ClaudeCli, ListedAgent } from '../ports/claude-cli'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Whereabouts } from './activity'
import type { Terminals } from '../terminal'
import type { Page } from '../ports/page'

export interface ResumeDependencies {
  cli: Pick<ClaudeCli, 'resumeInBackground' | 'stop' | 'remove'>
  /** Prüft den Arbeitsordner der Session. */
  files: Pick<EnvironmentFiles, 'folderAt'>
  whereabouts(sessionId: SessionId): Promise<Whereabouts>
  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
  cwdInEnvironment(environmentPath: AbsolutePath, sessionId: SessionId): Promise<AbsolutePath | undefined>
  sessionIdOf(attachId: string): Promise<string | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: SessionId): Promise<SessionId | undefined>
  /** Der gelistete Eintrag zur ID für `claude attach`, frisch abgefragt, auch unter vorläufiger ID. */
  jobOf(attachId: AttachId): Promise<ListedAgent | undefined>
  /** Bis zur Freigabe zählt ein Eintrag mit `attachId` unter anderer ID nicht als eigene Session. */
  holdStarting(attachId: AttachId, sessionId: SessionId): () => void
  pause(milliseconds: number): Promise<unknown>
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): je Session ein
   * Fortsetzen; danach bleibt sie dem Fenster reserviert, bis es sie anhängt.
   */
  terminals: Pick<Terminals, 'beginResume'>
}

/** Was beim Anhängen nach dem Fortsetzen gilt. */
interface ResumeClaim {
  /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
  attachId?: AttachId | undefined
}

/**
 * Der Eintrag entsteht ohne Warten: So kommt kein zweiter Start dazwischen. Ein
 * Doppelklick bekommt das Ergebnis des laufenden; ist die Session in der App
 * offen, gilt sie als fortgesetzt.
 */
export function resumeSession(
  deps: ResumeDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId,
  owner: Page
): Promise<ResumeSessionResult> {
  const begun = deps.terminals.beginResume(sessionId, owner, () => resume(deps, environmentPath, sessionId))
  if (begun === 'elsewhere') return Promise.resolve({ outcome: 'elsewhere' })
  if (begun === 'attached') return Promise.resolve({ outcome: 'resumed' })
  return begun.then(
    (): ResumeSessionResult => ({ outcome: 'resumed' }),
    (error: unknown): ResumeSessionResult => ({ outcome: 'failed', failure: failureOf(error) })
  )
}

/** Prüft den Ort direkt vor dem Start und startet, was nötig ist. */
async function resume(
  deps: ResumeDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId
): Promise<ResumeClaim> {
  // Bei einer unbekannten ID legte `claude --bg --resume` eine leere Session an.
  const cwd = /^[\w-]+$/.test(sessionId) ? await deps.cwdInEnvironment(environmentPath, sessionId) : undefined
  if (!cwd) throw new Failed('gone', messages().failures.resume.noHistory)
  // Die Session übernimmt den Ordner, in dem der Befehl läuft.
  if (!(await isFolder(deps.files, cwd))) throw new Failed('gone', messages().failures.resume.folderMissing(cwd))

  // Nach allem anderen Warten, damit bis zum Start wenig Zeit vergeht.
  const found = await deps.whereabouts(sessionId)
  if (found.running) {
    // Im Hintergrund genügt das Anhängen.
    if (found.location === 'background') return {}
    throw new Failed(
      'elsewhere',
      found.location === 'terminal' ? messages().failures.resume.inTerminal : messages().failures.resume.elsewhere
    )
  }
  // Läuft sie unter einer neuen ID, entstünde aus der alten eine zweite. Die
  // Liste eines Fensters kann dafür noch zu alt sein. Erst nach der Abfrage
  // oben: So fällt auch ein `/bg` auf, das bis dahin kam.
  if (await runsUnderNewId(deps, sessionId)) {
    throw new Failed('elsewhere', messages().failures.resume.newId)
  }
  if (found.stoppedAttachId) return { attachId: found.stoppedAttachId }
  await resumeInBackground(deps, sessionId, cwd)
  return {}
}

async function runsUnderNewId(
  { continuationOf, whereabouts }: ResumeDependencies,
  sessionId: SessionId
): Promise<boolean> {
  const seen = new Set([sessionId])
  let next = await continuationOf(sessionId)
  while (next && !seen.has(next)) {
    seen.add(next)
    if ((await whereabouts(next)).running) return true
    next = await continuationOf(next)
  }
  return false
}

/** So lange wartet das Fortsetzen höchstens auf den Prozess der Session; danach hängt es trotzdem an. */
export const START_WAIT_MS = 20_000
/** So oft fragt es dabei nach. */
export const START_POLL_MS = 500
/** Die Uhr von `claude` und der App: gleiche Maschine, etwas Spielraum. */
const CLOCK_SLACK_MS = 1_000

async function resumeInBackground(deps: ResumeDependencies, sessionId: SessionId, cwd: string): Promise<void> {
  const { cli, sessionIdOf } = deps
  const begun = Date.now()
  const { attachId, output, copy } = await cli.resumeInBackground(sessionId, cwd)
  // Lief die Session doch schon, startet `claude` stattdessen eine Kopie. Das
  // sagt seine Ausgabe, und die ID danach ist eine andere. Eins davon genügt.
  if (copy) await rejectCopy(cli, attachId, output)
  const unchecked = (message: string): Error => new Failed('cli-failed', `${message}\n${output}`)
  const startedId = await sessionIdOf(attachId).catch((error: unknown) => {
    throw unchecked(messages().failures.resume.listFailed(attachId, String(error)))
  })
  if (!startedId) throw unchecked(messages().failures.resume.notListed(attachId))
  if (startedId !== sessionId) await rejectCopy(cli, attachId, output)
  // Erst nach der Prüfung auf eine Kopie: Die hat auch eine andere ID.
  const release = deps.holdStarting(attachId, sessionId)
  try {
    await untilRunning(deps, attachId, sessionId, begun)
  } finally {
    release()
  }
}

/**
 * Wartet, bis der Prozess der Session unter ihrer ID läuft und nach `begun`
 * gestartet ist, höchstens `START_WAIT_MS`. Eine gescheiterte Abfrage wartet weiter.
 */
async function untilRunning(
  { jobOf, pause }: Pick<ResumeDependencies, 'jobOf' | 'pause'>,
  attachId: AttachId,
  sessionId: SessionId,
  begun: number
): Promise<void> {
  const until = Date.now() + START_WAIT_MS
  while (Date.now() < until) {
    const job = await jobOf(attachId).catch(() => undefined)
    if (job && runsAfter(job, sessionId, begun)) return
    await pause(START_POLL_MS)
  }
}

/** Der Eintrag ist der Prozess der Session, gestartet nach dem Fortsetzen. */
function runsAfter(job: ListedAgent, sessionId: SessionId, begun: number): boolean {
  if (job.sessionId !== sessionId || typeof job.pid !== 'number') return false
  return typeof job.startedAt !== 'number' || job.startedAt >= begun - CLOCK_SLACK_MS
}

/** Räumt die Kopie weg und wirft immer, mit der Auskunft, was aus ihr wurde. */
async function rejectCopy(cli: Pick<ClaudeCli, 'stop' | 'remove'>, attachId: AttachId, output: string): Promise<never> {
  const removed = await cli
    .stop(attachId)
    .then(async ({ exitCode }) => exitCode === 0 && (await cli.remove(attachId)).exitCode === 0)
    .catch(() => false)
  throw new Failed('cli-failed', `${messages().failures.resume.copy(attachId, removed)}\n${output}`)
}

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
 */
import { stat } from 'node:fs/promises'
import type { WebContents } from 'electron'
import type { ResumeSessionResult } from '../shared/session'
import { Failed, failureOf } from './failed'
import { runInBackground } from './new-session'
import type { Platform } from './platform'
import type { Whereabouts } from './sessions/activity'
import { isAttached } from './terminals'
import { scopeOf, WindowPart, type Disposable } from './ipc/window-scope'

export interface ResumeDependencies {
  platform: Pick<Platform, 'runClaude'>
  whereabouts(sessionId: string): Promise<Whereabouts>
  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
  cwdInEnvironment(environmentPath: string, sessionId: string): Promise<string | undefined>
  sessionIdOf(attachId: string): Promise<string | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: string): Promise<string | undefined>
}

/** Was beim Anhängen nach dem Fortsetzen gilt. */
export interface ResumeClaim {
  /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
  attachId?: string | undefined
}

interface Claim extends ResumeClaim {
  owner: WebContents
  result: Promise<ResumeSessionResult>
  /** Das Ergebnis steht noch aus. */
  pending: boolean
  /** Die Seite, die fortsetzen wollte, ist weg. Danach bleibt nichts reserviert. */
  abandoned?: boolean
}

/**
 * Sessions, die gerade fortgesetzt werden oder deren Fenster sie noch nicht
 * angehängt hat, nach der ID. Je Session gibt es nur ein Fortsetzen.
 */
const claims = new Map<string, Claim>()
/** Was ein Fenster fortsetzt, endet mit seinem Bereich. */
const claimsOfWindow = new WindowPart<Disposable>()

/** Der Eintrag entsteht ohne Warten: So kommt kein zweiter Start dazwischen. */
export function resumeSession(
  deps: ResumeDependencies,
  environmentPath: string,
  sessionId: string,
  owner: WebContents
): Promise<ResumeSessionResult> {
  const current = claims.get(sessionId)
  if (current && current.owner !== owner) return Promise.resolve({ outcome: 'elsewhere' })
  // Ein Doppelklick bekommt das Ergebnis des laufenden Starts.
  if (current?.pending) return current.result
  const result = resume(deps, environmentPath, sessionId).then(
    ({ attachId }): ResumeSessionResult => {
      claim.pending = false
      claim.attachId = attachId
      // Hat ihr Fenster sie inzwischen angehängt, ist nichts mehr zu reservieren.
      if (claim.abandoned || owner.isDestroyed() || isAttached(sessionId)) {
        remove(sessionId, claim)
      }
      return { outcome: 'resumed' }
    },
    (error: unknown): ResumeSessionResult => {
      claim.pending = false
      remove(sessionId, claim)
      return { outcome: 'failed', failure: failureOf(error) }
    }
  )
  const claim: Claim = { owner, result, pending: true }
  claims.set(sessionId, claim)
  claimsOfWindow.of(scopeOf(owner), () => ({ dispose: () => releaseResumesOf(owner) }))
  return result
}

function remove(sessionId: string, claim: Claim): void {
  if (claims.get(sessionId) === claim) claims.delete(sessionId)
}

/** Die Session wird gerade fortgesetzt, oder ihr Fenster hängt sie gleich an. */
export function isResuming(sessionId: string): boolean {
  return claims.has(sessionId)
}

/** Das Fenster, das die Session fortsetzt und noch nicht angehängt hat. */
export function resumingWindow(sessionId: string): WebContents | undefined {
  const owner = claims.get(sessionId)?.owner
  return owner?.isDestroyed() ? undefined : owner
}

/**
 * Darf `asking` die Session anhängen? `false`: Ein anderes Fenster hat sie
 * fortgesetzt. Wartet auf jedes laufende Fortsetzen, auch anderer Sessions:
 * Erst danach ist eine ungewollte Kopie wieder weg.
 */
export async function resumeClaimFor(
  sessionId: string,
  asking: WebContents
): Promise<ResumeClaim | false> {
  await Promise.all([...claims.values()].map(({ result }) => result))
  const claim = claims.get(sessionId)
  if (!claim) return {}
  return claim.owner === asking ? { attachId: claim.attachId } : false
}

/**
 * Nach dem Anhängen, gelungen oder nicht, ist die Session nicht mehr
 * reserviert. Bis dahin kommt kein anderes Fenster dazwischen.
 */
export function releaseResume(sessionId: string, owner: WebContents): void {
  const claim = claims.get(sessionId)
  if (claim && claim.owner === owner && !claim.pending) claims.delete(sessionId)
}

/**
 * Gibt frei, was ein Fenster noch nicht angehängt hat. Ein laufendes
 * Fortsetzen bleibt reserviert, bis es fertig ist: Sonst begänne ein zweites.
 */
function releaseResumesOf(owner: WebContents): void {
  for (const [sessionId, claim] of claims) {
    if (claim.owner !== owner) continue
    if (claim.pending) claim.abandoned = true
    else claims.delete(sessionId)
  }
}

/** Prüft den Ort direkt vor dem Start und startet, was nötig ist. */
async function resume(
  deps: ResumeDependencies,
  environmentPath: string,
  sessionId: string
): Promise<ResumeClaim> {
  // Bei einer unbekannten ID legte `claude --bg --resume` eine leere Session an.
  const cwd = /^[\w-]+$/.test(sessionId)
    ? await deps.cwdInEnvironment(environmentPath, sessionId)
    : undefined
  if (!cwd) throw new Failed('gone', 'Zu dieser Session gibt es in der Umgebung keinen Verlauf.')
  // Die Session übernimmt den Ordner, in dem der Befehl läuft.
  if (!(await isFolder(cwd))) throw new Failed('gone', `Der Arbeitsordner „${cwd}“ fehlt.`)

  // Nach allem anderen Warten, damit bis zum Start wenig Zeit vergeht.
  const found = await deps.whereabouts(sessionId)
  if (found.running) {
    // Im Hintergrund genügt das Anhängen.
    if (found.location === 'background') return {}
    throw new Failed(
      'elsewhere',
      found.location === 'terminal'
        ? 'Die Session läuft inzwischen in einem Terminal.'
        : 'Die Session läuft inzwischen woanders.'
    )
  }
  // Läuft sie unter einer neuen ID, entstünde aus der alten eine zweite. Die
  // Liste eines Fensters kann dafür noch zu alt sein. Erst nach der Abfrage
  // oben: So fällt auch ein `/bg` auf, das bis dahin kam.
  if (await runsUnderNewId(deps, sessionId)) {
    throw new Failed('elsewhere', 'Die Session läuft inzwischen unter einer neuen ID weiter.')
  }
  if (found.stoppedAttachId) return { attachId: found.stoppedAttachId }
  await resumeInBackground(deps, sessionId, cwd)
  return {}
}

async function runsUnderNewId(
  { continuationOf, whereabouts }: ResumeDependencies,
  sessionId: string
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

async function isFolder(path: string): Promise<boolean> {
  return stat(path).then(
    (stats) => stats.isDirectory(),
    () => false
  )
}

async function resumeInBackground(
  { platform, sessionIdOf }: ResumeDependencies,
  sessionId: string,
  cwd: string
): Promise<void> {
  const { attachId, output } = await runInBackground(
    platform,
    ['--bg', '--resume', sessionId],
    cwd,
    'claude --bg --resume'
  )
  // Lief die Session doch schon, startet `claude` stattdessen eine Kopie. Das
  // sagt seine Ausgabe, und die ID danach ist eine andere. Eins davon genügt.
  const announced = /started a copy as ([\w-]+)/.exec(output)?.[1]
  if (announced === attachId) await rejectCopy(platform, attachId, output)
  const unchecked = (why: string): Error =>
    new Failed(
      'cli-failed',
      `Die Session ${attachId} läuft im Hintergrund, aber ${why}. ` +
        `Ob sie eine Kopie ist, ließ sich nicht prüfen.\n${output}`
    )
  const startedId = await sessionIdOf(attachId).catch((error: unknown) => {
    throw unchecked(`„claude agents --json“ ist gescheitert (${String(error)})`)
  })
  if (!startedId) throw unchecked('„claude agents --json“ nennt sie nicht')
  if (startedId !== sessionId) await rejectCopy(platform, attachId, output)
}

/** Räumt die Kopie weg und wirft immer, mit der Auskunft, was aus ihr wurde. */
async function rejectCopy(
  platform: Pick<Platform, 'runClaude'>,
  attachId: string,
  output: string
): Promise<never> {
  // `rm` ohne Zwang: Es verwirft nichts, was nicht gesichert ist.
  const removed = await platform
    .runClaude(['stop', attachId])
    .then(async ({ exitCode }) => exitCode === 0 && (await platform.runClaude(['rm', attachId])).exitCode === 0)
    .catch(() => false)
  const fate = removed
    ? 'Die App hat die Kopie beendet und entfernt.'
    : `Die Kopie ${attachId} ließ sich nicht entfernen.`
  throw new Failed('cli-failed', `Die Session läuft schon, „claude“ hat eine Kopie gestartet. ${fate}\n${output}`)
}

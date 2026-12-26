/**
 * Die Übergabe eines Draft-PRs an den Autopiloten (remote-control/23). Sie steht als Label auf GitHub, damit jeder
 * Rechner sie liest (Entscheidung 1 in `idee-bis-pr.md`); hier steht die eine Regel, wann sie möglich ist.
 */
import { githubOf } from './pr-platform'
import type { PullRequest } from './pull-requests'
import { readDraft } from './remote/draft'

export const HANDOVER_LABEL = 'autopilot'
export const RUNNING_LABEL = 'autopilot:running'
export const QUESTION_LABEL = 'autopilot:question'

/** `queued`: Noch kein Rechner arbeitet daran. `question`: Der Autopilot braucht eine Antwort. */
export const handovers = ['queued', 'running', 'question'] as const
export type Handover = (typeof handovers)[number]

/** `resume`: Die Frage ist beantwortet, der Autopilot macht weiter. Doppelt schadet keiner davon. */
export const handoverMoves = ['give', 'take-back', 'resume'] as const
export type HandoverMove = (typeof handoverMoves)[number]

export function handoverOf(pr: Pick<PullRequest, 'platform'>): Handover | undefined {
  const github = githubOf(pr)
  const has = (label: string): boolean => !!github?.labels.includes(label)
  if (has(QUESTION_LABEL)) return 'question'
  if (has(RUNNING_LABEL)) return 'running'
  return has(HANDOVER_LABEL) ? 'queued' : undefined
}

/** Ein offener Entwurf mit Tickets, dessen Beschreibung keine Frage offen lässt und den niemand schon hat. */
export function mayHandOver(
  pr: Pick<PullRequest, 'platform' | 'closed' | 'merged' | 'description' | 'blockers'>,
  tickets: number
): boolean {
  if (!githubOf(pr)?.draft || pr.closed || pr.merged || pr.blockers.length) return false
  return tickets > 0 && !handoverOf(pr) && !readDraft(pr.description, []).open.length
}

/**
 * Warum die Übergabe oder ihr Zurücknehmen nicht ging. `open`: Fragen offen oder keine Tickets. `started`: Ein Rechner
 * hat angefangen. `fork`: Der Branch liegt in einem anderen Repository. `unpushed`: Im Worktree auf diesem Rechner liegt
 * noch etwas, das der Autopilot nicht sähe. `uncertain`: Ob es ankam, ist offen.
 */
export const handoverRefusals = [
  'busy',
  'missing',
  'open',
  'started',
  'fork',
  'unpushed',
  'signed-out',
  'rights',
  'github',
  'uncertain'
] as const
export type HandoverRefusal = (typeof handoverRefusals)[number]

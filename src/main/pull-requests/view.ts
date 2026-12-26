/**
 * Ein Pull Request zum Lesen für andere Teile (`shared/pull-request-view.ts`): Zeile und Einzelheiten, in der Größe
 * begrenzt. Was gekürzt ist, steht dabei. Rein; Lesen und Netz liegen bei `index.ts` und beim Anbieter der Fähigkeit.
 */
import { cappedPatch } from '../../shared/git/diff-lines'
import {
  isBlocked,
  isInReview,
  type PrCheckState,
  type PrFileView,
  type PrGlance,
  type PrView,
  type PrViewProblem
} from '../../shared/pull-request-view'
import { questionTexts } from '../../shared/autopilot/check-red'
import { handoverOf, mayHandOver } from '../../shared/pull-request-handover'
import type { PrInspection, PrMessage, PrReason, PrResult, PullRequest } from '../../shared/pull-requests'
import type { Ticket, WorkflowConfig } from '../../shared/workflow/model'
import { columnOf, isBuiltColumn } from '../../shared/workflow/board'
import type { PlatformCheck } from '../../shared/pr-checks'
import { startOf } from '../../shared/util/cut-text'
import { changedFiles, type ChangedFile } from './changed-files'

export { prTickets } from './checks'

/** So viele Tickets liest und zeigt die Ansicht höchstens. */
export const MAX_TICKETS = 100
const MAX_NAME = 500
const MAX_DESCRIPTION = 20_000
const MAX_QUESTION = 4_000
const MAX_CHECKS = 300
const MAX_COMMENTS = 100
const MAX_COMMENT = 4_000
const MAX_FILES = 300
const MAX_FILE_LINES = 400
const MAX_FILE_CHARS = 20_000
const MAX_DIFF_CHARS = 300_000
/** So viele Commits nennt der lokale Vergleich höchstens (`compare`). */
const LOCAL_COMMITS = 100

const name = (text: string): string => startOf(text, MAX_NAME)

interface PrTicket {
  path: string
  ticket: Ticket | undefined
}

function isBuilt({ ticket }: PrTicket, config: WorkflowConfig): boolean {
  return !!ticket && isBuiltColumn(columnOf(ticket, config), config)
}
function progressOf(tickets: readonly PrTicket[], config: WorkflowConfig): Pick<PrGlance, 'progress'> {
  if (!tickets.length) return {}
  return { progress: { built: tickets.filter((ticket) => isBuilt(ticket, config)).length, total: tickets.length } }
}

/** Die jüngste Frage im ersten ungebauten Ticket, das eine hat: Der Autopilot baut der Reihe nach. */
export function questionIn(tickets: readonly PrTicket[], config: WorkflowConfig): string | undefined {
  for (const item of tickets) {
    const asked = !isBuilt(item, config) && questionTexts(item.ticket?.comments ?? '').at(-1)
    if (asked) return startOf(asked, MAX_QUESTION)
  }
  return undefined
}

export function glanceOf(pr: PullRequest, tickets: readonly PrTicket[], config: WorkflowConfig): PrGlance {
  const { platform, updatedAt } = pr
  const ci = platform?.signals?.ci
  const handover = handoverOf(pr)
  const { progress } = progressOf(tickets, config)
  const question = handover === 'question' ? questionIn(tickets, config) : undefined
  // Alles gebaut und niemand mehr daran: Jetzt ist der Nutzer dran, auch wenn die Plattform noch einen Entwurf zeigt.
  const built = !!progress && progress.built === progress.total && !handover
  return {
    id: pr.id,
    ...(platform && { number: platform.number, platform: platform.kind }),
    title: name(pr.title),
    stage: pr.stage,
    draft: platform?.draft ?? false,
    review: isInReview(pr) || built,
    blocked: isBlocked(pr),
    // Ohne Datensatz steht nur das Label da, nicht der Grund.
    blockers: pr.blockers
      .filter((ref) => ref !== 'blocked')
      .slice(0, 5)
      .map(name),
    ...(ci && ci !== 'unknown' && { ci }),
    ...(progress && { progress }),
    ...(handover && { handover }),
    ...(question && { question }),
    ...(!built && mayHandOver(pr, tickets.length) && { ready: true }),
    ...(updatedAt !== undefined && { updatedAt })
  }
}

const STATES: Record<string, PrCheckState> = {
  success: 'passed',
  failure: 'failed',
  error: 'failed',
  timed_out: 'failed',
  startup_failure: 'failed',
  action_required: 'failed',
  queued: 'running',
  in_progress: 'running',
  pending: 'running',
  waiting: 'running',
  requested: 'running',
  skipped: 'skipped',
  neutral: 'skipped',
  cancelled: 'cancelled'
}

const TYPED: Record<PlatformCheck['state'], PrCheckState> = {
  passed: 'passed',
  failed: 'failed',
  running: 'running',
  cancelled: 'cancelled',
  stale: 'unknown',
  skipped: 'skipped',
  'not-applicable': 'skipped',
  unknown: 'unknown'
}

/** Ohne `runs` (Azure DevOps) die Checks selbst; fehlt davon etwas, darf der Rest nicht wie „alles bestanden“ aussehen. */
function typedChecks({ checks, checksPassed }: PrInspection): Pick<PrView, 'checks'> {
  const shown = checks.slice(0, MAX_CHECKS).map((check) => ({ name: name(check.name), state: TYPED[check.state] }))
  const open = shown.some(({ state }) => state !== 'passed' && state !== 'skipped')
  return checksPassed === undefined && !open ? {} : { checks: shown }
}

function checksOf(inspection: PrInspection): Pick<PrView, 'checks'> {
  const { runs } = inspection
  if (!runs) return typedChecks(inspection)
  return {
    checks: runs.slice(0, MAX_CHECKS).map(({ name: title, result, ms }) => ({
      name: name(title),
      state: STATES[result] ?? 'unknown',
      ...(ms !== undefined && { ms })
    }))
  }
}

function commentsOf(messages: PrMessage[] | undefined): Pick<PrView, 'comments'> {
  if (!messages) return {}
  const items = [...messages]
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    .slice(-MAX_COMMENTS)
    .map(({ author, body, at, place }) => ({
      author: name(author),
      body: startOf(body, MAX_COMMENT),
      ...(body.length > MAX_COMMENT && { cut: true as const }),
      ...(at !== undefined && { at }),
      ...(place && { place: name(place) })
    }))
  return { comments: { items, total: messages.length } }
}

/** Höchstens so viele Zeilen und Zeichen, bis zum Ende der letzten ganzen Zeile. */
function shortPatch(patch: string): string {
  const lines = cappedPatch(patch, MAX_FILE_LINES).patch
  return lines.length > MAX_FILE_CHARS ? lines.slice(0, lines.lastIndexOf('\n', MAX_FILE_CHARS) + 1) : lines
}

function fileView({ path, added, removed, patch, complete }: ChangedFile, room: number): PrFileView {
  const file = { path: name(path), added, removed }
  if (!patch) return { ...file, patch, ...(!complete && { gap: 'none' as const }) }
  const shown = shortPatch(patch)
  if (shown.length > room) return { ...file, patch: '', gap: 'large' }
  return { ...file, patch: shown, ...((!complete || shown.length < patch.length) && { gap: 'cut' as const }) }
}

function filesOf({ diff, files }: PrInspection): Pick<PrView, 'files'> {
  const all = changedFiles(diff, files)
  const sum = (key: 'added' | 'removed') => all.reduce((total, file) => total + file[key], 0)
  let room = MAX_DIFF_CHARS
  const items = all.slice(0, MAX_FILES).map((file) => {
    const shown = fileView(file, room)
    room -= shown.patch.length
    return shown
  })
  return { files: { items, total: all.length, added: sum('added'), removed: sum('removed') } }
}

const NAMED: Partial<Record<PrReason | 'differs', PrViewProblem>> = {
  differs: 'differs',
  offline: 'offline',
  'signed-out': 'signed-out',
  stale: 'stale',
  missing: 'missing',
  conflict: 'conflict',
  busy: 'busy',
  unsupported: 'unsupported'
}

function inspected(result: PrResult<PrInspection>): Partial<PrView> {
  if ('reason' in result) return { problem: NAMED[result.reason] ?? 'unavailable' }
  const { commits, files, remoteProblem, messages, diffMissing } = result.value
  return {
    ...(!diffMissing && {
      commits: { count: commits.length, more: !files && commits.length >= LOCAL_COMMITS },
      ...filesOf(result.value)
    }),
    ...checksOf(result.value),
    ...commentsOf(messages),
    ...(remoteProblem && { problem: NAMED[remoteProblem] ?? 'unavailable' })
  }
}

/** `mehrere-konten/21 Konto je Projekt`; ohne lesbares Ticket der Name seiner Datei. */
function ticketView({ path, ticket }: PrTicket, config: WorkflowConfig): PrView['tickets']['items'][number] {
  if (!ticket) return { name: name(path.replace(/^.*?([^/]+)\/issues\/([^/]+)\.md$/, '$1/$2')) }
  const column = columnOf(ticket, config)
  return {
    name: name(`${ticket.feature}/${ticket.number} ${ticket.title}`),
    state: config.columns.find(({ id }) => id === column)?.title ?? column
  }
}

export function viewOf(
  pr: PullRequest,
  tickets: readonly PrTicket[],
  config: WorkflowConfig,
  result: PrResult<PrInspection>
): PrView {
  const { assignees, branch, base, platform } = pr
  // Die Liste der Plattform kann den Text kürzen; ohne eigenen Datensatz gilt der volle aus den Einzelheiten.
  const full = pr.local || 'reason' in result ? undefined : result.value.description
  const description = full ?? pr.description
  return {
    description: startOf(description, MAX_DESCRIPTION),
    ...(description.length > MAX_DESCRIPTION && { descriptionCut: true as const }),
    author: name(platform?.author ?? ''),
    assignees: assignees.slice(0, 20).map(name),
    branch,
    base,
    tickets: {
      items: tickets.map((ticket) => ticketView(ticket, config)),
      total: Math.max(pr.tickets.length, tickets.length)
    },
    ...inspected(result)
  }
}

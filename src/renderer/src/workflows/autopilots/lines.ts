/** Was eine Zeile und der Dialog der Autopiloten in Worten sagen (workflows/76). */
import type { ClaimWait } from '../../../../shared/pull-request-claim'
import { pullRequestClaimTexts } from '../../../../shared/i18n/pull-request-claims'
import type { PrWatchState } from '../../../../shared/pull-request-watch'
import type { Messages } from '../../../../shared/i18n'
import type { Trigger } from '../../../../shared/workflows/triggers'
import { currentLanguage } from '../../composables/use-i18n'
import { formatWhen } from '../../util/format'
import { describeEvent, type ProjectChoices } from '../event-names'
import { libraryError } from '../library'
import type { Autopilot, AutopilotRun } from '../../../../shared/workflows/autopilots/list'
import type { SetupProblem } from './setup'
import { texts } from './texts'

type Workflows = Messages['workflows']

/** Der Auslöser in einer Zeile: ein Ereignis mit seinem Filter, sonst die Art mit ihrem Ziel. */
export function triggerLine(trigger: Trigger, project: ProjectChoices, labels: Workflows['monitor']['triggers']) {
  if (trigger.kind === 'event') return describeEvent(trigger.event, trigger.where ?? {}, project)
  const kind = labels[trigger.kind]
  if (trigger.kind === 'schedule') return `${kind} · ${trigger.minutes} ${labels.minutes}`
  return 'path' in trigger ? `${kind} · ${trigger.path}` : kind
}

export function stateLine({ state, reason }: Pick<Autopilot, 'state' | 'reason'>): string {
  const t = texts()
  return reason ? `${t.states[state]} · ${t.paused[reason]}` : t.states[state]
}

/** „PR 341 · Suche nach Dateinamen · gestartet vor 24 Min.“; den Titel nur, wenn die App ihn schon kennt. */
function runLine({ phase, pull, at }: AutopilotRun, title: string | undefined, now: number): string {
  const t = texts()
  const when = formatWhen(at, now)
  const words = {
    running: t.started,
    'needs-you': t.started,
    halted: t.started,
    finished: t.finished,
    stopped: t.stopped
  }
  return [pull && pullRequestClaimTexts[currentLanguage()].pull(pull), title, words[phase](when)]
    .filter(Boolean)
    .join(' · ')
}

/** Worauf ein Start an einem Pull Request wartet (workflows/85, 86): „PR 341 · beansprucht von Büro“. */
function claimLine({ pull, reason, machine }: ClaimWait): string {
  const t = pullRequestClaimTexts[currentLanguage()]
  const held = machine ? t.claimedBy(machine) : t.claimedByUnknown
  const word = { ...t.reasons, claimed: held, limit: t.limit }[reason]
  return `${t.pull(pull)} · ${word}`
}

/** Was hinter dem Zustandswort steht: der Lauf, was dich braucht, warum ein Pull Request wartet und wie viele Starts warten. */
export function detailsOf(
  row: Pick<Autopilot, 'run' | 'activation'>,
  /** Der Titel des Pull Requests und worauf ein angehaltener Lauf wartet (`useLaneUntil`). */
  { title, until }: { title?: string | undefined; until?: string | undefined },
  now: number,
  monitor: Workflows['monitor']
) {
  const { run, activation } = row
  const missed = activation?.status === 'waiting' && `${monitor.triggers.missed} · ${activation.missed}`
  return [
    run && runLine(run, title, now),
    run?.phase === 'halted' && until,
    run?.blockedBy && monitor.errors[run.blockedBy],
    missed,
    activation?.claim && claimLine(activation.claim),
    activation?.queued && texts().queued(activation.queued)
  ].filter((line) => typeof line === 'string')
}

/**
 * Der Zustand einer Aktivierung außerhalb der Autopiloten; ausgesetzt mit demselben Grund wie dort, aktiv mit dem, warum
 * der letzte Lauf nicht startete (workflows/28).
 */
export function activationLine(
  { status, reason, notStarted }: Pick<NonNullable<Autopilot['activation']>, 'status' | 'reason' | 'notStarted'>,
  words: Workflows['monitor']['triggers']
): string {
  if (reason) return stateLine({ state: 'paused', reason })
  if (status !== 'active' || !notStarted) return words[status]
  const { ticketHeld, ticketRemote, ticketUnknown, ticketHeadless } = words
  return { held: ticketHeld, remote: ticketRemote, unknown: ticketUnknown, headless: ticketHeadless }[notStarted]
}

/** Wann Minimap GitHub zuletzt las: „gelesen vor 5 Min.“ */
export function githubRead({ at }: PrWatchState, now: number): string | undefined {
  const t = texts().github
  if (at === null) return undefined
  return now - at < 60_000 ? t.now : t.at(formatWhen(at, now))
}

export function problemText(problem: SetupProblem, t: Workflows): string {
  const own = texts()
  switch (problem.kind) {
    case 'name':
      return own.nameInvalid
    case 'unpublished':
      return own.unpublished
    case 'draft':
      return own.draftChanged
    case 'loop':
      return own.loop
    case 'rights':
      return own.rightsChanged
    case 'library':
      return problem.problem.reason === 'exists' ? own.nameTaken : libraryError(problem.problem, t.library)
    case 'run':
      return t.monitor.errors[problem.reason]
  }
}

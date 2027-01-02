/**
 * Welche Angabe ein Filter braucht, damit ein Ereignis nicht ständig weckt (remote-control/236): Commits entstehen überall
 * und dauernd. Es zählt nur ein ganzer Wert, kein Anfang.
 */
import type { WhereData } from '../contract/events/where'
import { asObject } from '../util/as-object'

/** Neue Commits in einem Branch auf GitHub: Ohne Namen gäbe es nichts zu lesen, das gilt auch für Autopiloten. */
export const BRANCH_PUSHED = 'pull-requests.branch-pushed'
/** Ereignisse, die denselben neuen Commit melden können. */
export const COMMIT_EVENTS: readonly string[] = [BRANCH_PUSHED, 'pull-requests.commit-pushed', 'git.head-moved']

type MissingFilter = 'needs-branch' | 'needs-branch-or-checkout' | 'needs-number-or-branch'

const REQUIRED: Readonly<Record<string, { fields: readonly string[]; missing: MissingFilter }>> = {
  [BRANCH_PUSHED]: { fields: ['branch'], missing: 'needs-branch' },
  'git.head-moved': { fields: ['branch', 'checkout'], missing: 'needs-branch-or-checkout' },
  'pull-requests.commit-pushed': { fields: ['number', 'branch'], missing: 'needs-number-or-branch' }
}

/** Von diesen Feldern braucht ein Filter mindestens eines: ein Abo eines Chats oder ein Autopilot (`lacksBranch`). */
export const requiredFields = (event: string, by: 'chat' | 'autopilot'): readonly string[] | undefined =>
  by === 'chat' || event === BRANCH_PUSHED ? REQUIRED[event]?.fields : undefined

/** Was einem Abo eines Chats fehlt. Die Arbeitskopie darf leer sein: Das ist der Hauptordner. */
export function missingFilter(event: string, where: unknown): MissingFilter | undefined {
  const required = REQUIRED[event]
  const given = asObject(where)
  const named = (field: string) => typeof given[field] === 'string' && (field === 'checkout' || given[field] !== '')
  return required && !required.fields.some(named) ? required.missing : undefined
}

/** Neuer Kommentar: Im öffentlichen Repository schreibt ihn auch, wer dort sonst nichts darf. */
const COMMENT = 'pull-requests.comment-added'
const OUTSIDER = 'outsider'

/** Kommentare Fremder zählen nur, wo der Filter sie ausdrücklich nennt. */
export function heardFrom(event: string, where: WhereData | undefined): WhereData | undefined {
  return event === COMMENT && where?.['author'] !== OUTSIDER ? { ...where, author: 'writer' } : where
}

/** Ob ein Filter Kommentare Fremder einschließt: Ein Chat braucht dafür ein eigenes Ja, einen Autopiloten starten sie nie. */
export const hearsOutsiders = ({ event, where }: { kind?: string; event?: string; where?: unknown }): boolean =>
  event === COMMENT && asObject(where)['author'] === OUTSIDER

/** Der Branch, auf dessen Commits jemand hört. */
export function branchOf({ event, where }: { event: string; where?: unknown }): string | undefined {
  const { branch } = asObject(where)
  return event === BRANCH_PUSHED && typeof branch === 'string' && branch ? branch : undefined
}

/** Ein Auslöser oder Warteknoten auf Commits, der keinen Branch nennt. */
export const lacksBranch = (trigger: { kind: string; event?: string; where?: unknown }): boolean =>
  trigger.kind === 'event' &&
  trigger.event !== undefined &&
  requiredFields(trigger.event, 'autopilot') !== undefined &&
  missingFilter(trigger.event, trigger.where) !== undefined

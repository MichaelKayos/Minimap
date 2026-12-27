import type { Messages } from '../../../shared/i18n/de'
import { isComplete, stepLine, type Build } from './start-steps'

/**
 * Was ein Aufbau von `previous` nach `next` ansagt, oder nichts. Ohne Vorgänger
 * sagt ein fertiger Aufbau nichts: Das ist eine Session, die schon lief.
 */
export function buildAnnouncement(
  previous: Build | undefined,
  next: Build | undefined,
  t: Pick<Messages, 'start'>
): string | undefined {
  if (!next) return undefined
  if (next.failure !== undefined) {
    return previous?.failure === next.failure ? undefined : `${stepLine(next)}: ${next.failure}`
  }
  if (isComplete(next)) return previous && !isComplete(previous) ? t.start.steps.ready : undefined
  const line = stepLine(next)
  return line && line !== (previous ? stepLine(previous) : '') ? line : undefined
}

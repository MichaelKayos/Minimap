/**
 * „Vorhandene aufnehmen“ (workflows/86): Was ein Pull Request jetzt ist, so gesagt, wie das Ereignis dazu es gesagt hätte. Ob
 * der Stand das Ereignis noch erkennen lässt, sagt dessen Eintrag im Katalog (`standing`).
 */
import { coreEventEntry } from '../../contract/events'
import type { PullStanding } from '../../contract/events/define'
import { isCoreName } from '../trigger-events'
import type { Trigger } from '../triggers'

const standingOf = (trigger: Trigger) =>
  trigger.kind === 'event' && isCoreName(trigger.event) ? coreEventEntry(trigger.event).standing : undefined

/** Ob sich am Stand eines Pull Requests erkennen lässt, dass er zum Auslöser passt. */
export const takesExisting = (trigger: Trigger): boolean => !!standingOf(trigger)

export const existingDetails = (trigger: Trigger, pull: PullStanding) => standingOf(trigger)?.(pull) ?? []

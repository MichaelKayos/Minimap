/**
 * Warum der Autopilot auf sein Konto wartet (mehrere-konten/04, 08): abgemeldet, entfernt, doppelt oder nicht
 * erreichbar. Das ist kein Fehlstart: Die Tickets bleiben abholbar, und er macht weiter, sobald das Konto wieder geht.
 * Auf das Limit wartet er nach `limit-wait.ts`. Gespeichert wird nichts, nach einem Neustart prüft er neu.
 */
import * as v from 'valibot'
import { ACCOUNT_STOPS, isAccountStop, type AccountStop } from '../cli-calls/types'
import type { UnattendedStartOutcome } from './unattended-start'

export const accountNeed = v.picklist(['signed-out', ...ACCOUNT_STOPS])
export type AccountNeed = 'signed-out' | AccountStop

/** Der Grund am Konto, wenn einer den Start aufhielt; `undefined`: Er gelang, die CLI lief schon, oder es lag an etwas anderem. */
export function accountNeedOf(result: UnattendedStartOutcome): AccountNeed | undefined {
  if (!('reason' in result) || result.launched) return undefined
  return knownNeed(result.failure)
}

/** Derselbe Grund aus der Art eines Fehlers. */
export const knownNeed = (failure: unknown): AccountNeed | undefined =>
  failure === 'signed-out' || isAccountStop(failure) ? failure : undefined

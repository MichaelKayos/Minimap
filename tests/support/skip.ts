/**
 * Übersprungene Tests nennen ihren Grund (infrastructure/27): `tests/skipped-reporter.ts` liest ihn aus
 * `context.skip(bedingung, grund)`. `skipIf` und `runIf` kennen keinen; ein Test ruft darum `skip` selbst auf, ein
 * ganzer Block `skipAllIf`.
 */
import { beforeEach } from 'vitest'

/**
 * Überspringt jeden Test des umgebenden Blocks mit `reason`, wenn `when` gilt, und gibt `when` zurück. Anders als bei
 * `describe.skipIf` laufen `beforeAll` und `afterAll` des Blocks weiter: Wer dort Plattformeigenes tut, fragt das
 * Ergebnis ab.
 */
export function skipAllIf(when: boolean, reason: string): boolean {
  beforeEach(({ skip }) => skip(when, reason))
  return when
}

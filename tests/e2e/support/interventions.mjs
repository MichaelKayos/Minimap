// Eingriffe des Gerüsts (testarchitektur/96): wiederholter Start der App, hart beendeter Prozess, nicht zurückgesetztes
// Profil. Sie machen den Lauf nicht rot, stehen aber im Urteil und in der Ausgabe von run.mjs (`interventions` in
// scripts/lib/e2e-expected.mjs), auf demselben Weg wie Abweichungen vom Vertrag (support/forward-logs.mjs).
import { test } from '@playwright/test'
import { appendFileSync } from 'node:fs'

/** Der laufende Fall, oder `undefined`, wenn keiner läuft. */
export function runningCase() {
  try {
    return test.info()
  } catch {
    return undefined
  }
}

/**
 * Meldet einen Eingriff, mit dem Fall, bei dem er geschah. Synchron: Die Zeile muss stehen, bevor der Worker endet.
 * @param {string} message
 */
export function reportIntervention(message) {
  const during = runningCase()
  const line = `${message}${during ? ` (bei: ${during.titlePath.filter(Boolean).join(' › ')})` : ''}`
  console.warn(`[harness] ${line}`)
  const file = process.env.MINIMAP_E2E_INTERVENTIONS
  if (file) appendFileSync(file, `${line.replaceAll('\n', ' ')}\n`)
}

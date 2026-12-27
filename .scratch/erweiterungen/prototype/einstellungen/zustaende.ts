/**
 * Zustände und Randfälle des Clickdummys erweiterungen/06. Die Erweiterungen kommen aus `daten.ts`: Ein Randfall oder
 * `#last` wählt die Grundliste, der Zustand verändert sie (Vertrauen fehlt, Absturz, abgesicherter Start).
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'
import { allReasons, changedTrust, coreOnly, crashed, firstTrust, load, longNames, normal, safeMode } from './daten'

export const states: Record<string, string> = {
  liste: 'Einstellungen › Erweiterungen',
  einstellungen: 'Einstellungen einer Erweiterung offen',
  vertrauen: 'Vertrauensfrage beim Öffnen des Ordners',
  'vertrauen-erneut': 'Vertrauensfrage nach einer Änderung',
  abgestuerzt: 'Leise Meldung nach einem Absturz',
  abgesichert: 'Abgesicherter Start',
  entwickler: 'Entwicklermodus'
}

/** Zustände, die das Raster zeigen statt der Seite Einstellungen: Dort landet man beim Öffnen und beim Absturz. */
export const onGrid = new Set(['vertrauen', 'vertrauen-erneut', 'abgestuerzt'])

/** Zustände mit offener Vertrauensfrage. */
export const asksTrust = new Set(['vertrauen', 'vertrauen-erneut'])

export const edgeCases: Record<string, EdgeCase> = {
  'nur-eingebaut': { label: 'Nur eingebaute Erweiterungen' },
  'jeder-grund': { label: 'Jeder Grund auf einmal (abgestürzt, lädt nicht, zu neu, braucht, nicht vertraut)' },
  'lange-namen': { label: 'Sehr lange Namen und Kennungen' }
}

/** Die Liste, bevor der Zustand sie ändert. */
function base(isOn: (edgeCase: string) => boolean, withLoad: boolean): ExtensionEntry[] {
  if (isOn('nur-eingebaut')) return coreOnly
  if (isOn('jeder-grund')) return allReasons
  if (isOn('lange-namen')) return longNames
  return withLoad ? load : normal
}

const byState: Record<string, (entries: readonly ExtensionEntry[]) => ExtensionEntry[]> = {
  vertrauen: firstTrust,
  'vertrauen-erneut': changedTrust,
  abgestuerzt: crashed,
  abgesichert: safeMode
}

/** Die Erweiterungen für Zustand, Randfälle und Lastdaten. */
export function entriesFor(state: string, isOn: (edgeCase: string) => boolean, withLoad: boolean): ExtensionEntry[] {
  const entries = base(isOn, withLoad)
  return byState[state]?.(entries) ?? [...entries]
}

export const hint =
  'Einstellungen öffnen über das Zahnrad unten in der Leiste; die Gruppe „Erweiterungen“ steht am Ende der Seite. ' +
  'Das Menü Hilfe → „Ohne Erweiterungen neu starten“ gibt es im Browser nicht: Es ist der Zustand „Abgesicherter Start“. ' +
  'Schalter, Vertrauen und Einstellungen schreiben nichts, stehen aber im Protokoll unten (Kanäle sind Vorschläge).'

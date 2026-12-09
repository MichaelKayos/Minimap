/**
 * Welche Meldung zu einem Grund gehört, aus dem das Schreiben einer Datei nicht
 * ging. Der Hauptprozess liefert den Grund (`FileReason`), diese Tabelle wählt den Text.
 */
import type { Messages } from '../i18n'

type SaveTexts = Messages['failures']['save']

/** Die Meldung zu einem Grund, aus dem das Schreiben nicht ging; ohne eigene Meldung `notSaved`. */
const problemTexts: Readonly<Partial<Record<string, (text: SaveTexts) => string>>> = {
  missing: (text) => text.folderGone,
  'not-a-file': (text) => text.notAFile,
  outside: (text) => text.outside,
  locked: (text) => text.noPermission,
  denied: (text) => text.noPermission,
  'no-space': (text) => text.diskFull,
  'read-only': (text) => text.readOnly,
  exists: (text) => text.existsNow
}

/** Die Meldung zu `reason`; ohne eigene Meldung `notSaved`. */
export function saveProblemText(reason: string, text: SaveTexts): string {
  return (Object.hasOwn(problemTexts, reason) ? problemTexts[reason]?.(text) : undefined) ?? text.notSaved
}

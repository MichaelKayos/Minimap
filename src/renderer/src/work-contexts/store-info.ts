/**
 * Der Bestand der Arbeitsstände als Ganzes, ohne DOM (S-60, S-61; ADR 0028): Platzbedarf als Wert und
 * was Minimap nach einer Rücksicherung erneut gelöscht und widerrufen hat, als Zustandswort mit Zahlen.
 * Nie mit Namen: Der Bestand nennt nur Kennungen, und die bleiben im Hauptprozess.
 */
import type { Messages } from '../../../shared/i18n/de'
import type { StoreInfo } from '../../../shared/work-contexts/deletion'

const KB = 1024
const MB = KB * 1024

/** Bytes als kB, ab 1 MB als MB, ab 1 GB als GB mit höchstens einer Stelle. */
export function storeSize(bytes: number, locale: string): string {
  const [value, unit] =
    bytes >= 1024 * MB
      ? [bytes / (1024 * MB), 'gigabyte']
      : bytes >= MB
        ? [bytes / MB, 'megabyte']
        : [bytes / KB, 'kilobyte']
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    maximumFractionDigits: unit === 'kilobyte' ? 0 : 1
  }).format(value)
}

/** Ohne Rücksicherung nichts; sonst das Zustandswort mit den erneut angewendeten Löschungen und Widerrufen. */
export function restoredText(
  restored: StoreInfo['restored'],
  words: Messages['workContextDeletion']['restored']
): string | undefined {
  const parts = [
    ...(restored.contexts ? [words.contexts(restored.contexts)] : []),
    ...(restored.grants ? [words.grants(restored.grants)] : [])
  ]
  return parts.length ? [words.state, ...parts].join(' · ') : undefined
}

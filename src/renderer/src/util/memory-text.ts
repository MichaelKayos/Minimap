/** Speicher als Text in der Sprache der App. Eigene Datei: `format.ts` lädt vor dem ersten Bild, dies nur mit seinen Nutzern. */
import { currentLocale } from '../composables/use-i18n'

const MB = 1024 * 1024

/**
 * Speicher in MB, ab 1 GB in GB mit einer Stelle. Der Systemmonitor und der Dialog „Ollama starten“ teilen es; es
 * gehört dem Kern, damit der Dialog ohne den Systemmonitor bleibt (Probe „Entfernen“, erweiterungen/22).
 */
export function memoryText(bytes: number): string {
  const megabytes = bytes / MB
  const [value, unit, digits] = megabytes >= 1024 ? [megabytes / 1024, 'gigabyte', 1] : [megabytes, 'megabyte', 0]
  return new Intl.NumberFormat(currentLocale(), {
    style: 'unit',
    unit,
    maximumFractionDigits: digits
  }).format(value)
}

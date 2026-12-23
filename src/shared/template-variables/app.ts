/** Die Variablen der App (cli-aufrufe/36, Q12): Datum und Sprache, eingesetzt beim Start. */
import type { TemplateVariable } from './types'

export const appVariables: readonly TemplateVariable[] = [
  {
    id: 'date',
    names: { de: 'datum', en: 'date' },
    description: 'date',
    context: 'app',
    uses: [{ use: 'start' }, { use: 'cli' }],
    resolve: ({ date }) => date
  },
  {
    id: 'language',
    names: { de: 'sprache', en: 'language' },
    description: 'language',
    context: 'app',
    uses: [{ use: 'start' }, { use: 'cli' }],
    resolve: ({ language }) => language
  }
]

/** Das Datum des Rechners, ISO (`2026-12-21`), in seiner Zeitzone: der Wert von `datum` beim Start und im Aufruf. */
export const isoDay = (now: Date): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')

import { cliCalls as de } from './de/cli-calls'
import { templateVariables as variablesDe } from './de/template-variables'
import { cliCalls as en } from './en/cli-calls'
import { templateVariables as variablesEn } from './en/template-variables'

export type { CliCallMessages } from './de/cli-calls'

/**
 * Die Texte des Teils „Aufruf“ (cli-aufrufe/10) und der Vorlagenvariablen (cli-aufrufe/38) außerhalb des Katalogs: Nur
 * die nachgeladenen Einstellungen lesen sie, so bleiben sie aus dem Einstieg der Oberfläche (`npm run budget`).
 */
export const cliCallMessages = {
  de: { cliCalls: de, templateVariables: variablesDe },
  en: { cliCalls: en, templateVariables: variablesEn }
}

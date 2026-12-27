/**
 * Die Texte der Oberfläche in Deutsch und Englisch (docs/adr/0005). Hauptprozess
 * und Oberfläche lesen denselben Katalog.
 *
 * - `de/` ist die Quelle, `en/` hat dieselbe Form. Ein fehlender Eintrag lässt
 *   `npm run typecheck` scheitern.
 * - Ein Eintrag ist Text oder eine Funktion mit Parametern. Anführungszeichen
 *   und Einzahl/Mehrzahl stehen im Katalog, nicht am Aufruf.
 * - Nur Text der Oberfläche. Logs bleiben deutsch, und was an `claude` geht
 *   oder auf dessen Bildschirm gesucht wird, kommt nie von hier
 *   (.scratch/app-rahmen/specs/i18n.md, Abschnitt 3).
 */
import { de, type Messages } from './de'
import { en } from './en'
import type { Language } from './language'

export type { Messages }

export * from './language'

const catalogues: Record<Language, Messages> = { de, en }

export function messagesFor(language: Language): Messages {
  return catalogues[language]
}

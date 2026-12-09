/**
 * Die Sprache eines Prozesses, für Code ohne Vue: Hauptprozess und Adapter.
 * Ohne Electron, damit Unit-Tests sie nutzen können: Dort gilt Deutsch, bis ein
 * Test `useLanguage('en')` aufruft. Im Hauptprozess bestimmt sie
 * `src/main/i18n/language.ts`; die Oberfläche hat ihren eigenen, reaktiven Stand
 * (`src/renderer/src/composables/use-i18n.ts`).
 */
import { messagesFor, type Language, type Messages } from '.'

let current: Language = 'de'

/** Bei jedem Gebrauch neu holen, nicht merken: Die Sprache kann wechseln. */
export function messages(): Messages {
  return messagesFor(current)
}

export function useLanguage(language: Language): void {
  current = language
}

/** Die Sprache dieses Prozesses, etwa für Vorgaben, die nicht aus dem Katalog kommen. */
export function processLanguage(): Language {
  return current
}

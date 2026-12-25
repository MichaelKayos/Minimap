/**
 * Alle Texte der Oberfläche, reaktiv, für nachgeladene Ansichten. Sprache und Texte der Startseite hält
 * `use-start-i18n.ts`; Code im Einstieg nimmt nur das, sonst lädt der ganze Katalog vor dem ersten Bild
 * (performance/11, `npm run budget`).
 *
 * `m()` liest den Katalog der aktuellen Sprache. In Vorlagen, `computed` und
 * Funktionen, die von dort aufgerufen werden, folgt der Text so jedem Wechsel.
 * Texte nie auf Modulebene in Konstanten ablegen: Die schalten nicht um.
 */
import { computed, type ComputedRef } from 'vue'
import { messagesFor, type Messages } from '../../../shared/i18n'
import { windowLanguage } from './use-start-i18n'

export { currentLanguage, currentLocale, setLanguage } from './use-start-i18n'

const messages = computed(() => messagesFor(windowLanguage.value))

/** Die Texte der aktuellen Sprache. */
export function m(): Messages {
  return messages.value
}

/** Für `<script setup>`: in der Vorlage als `{{ t.start.title }}`. */
export function useMessages(): ComputedRef<Messages> {
  return messages
}

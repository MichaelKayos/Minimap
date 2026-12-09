/**
 * Die Sprache der Oberfläche, reaktiv. Das Fenster kennt sie beim Laden
 * (`window.minimap.language`) und folgt danach dem Menü (`app.onLanguageChanged`).
 *
 * `m()` liest den Katalog der aktuellen Sprache. In Vorlagen, `computed` und
 * Funktionen, die von dort aufgerufen werden, folgt der Text so jedem Wechsel.
 * Texte nie auf Modulebene in Konstanten ablegen: Die schalten nicht um.
 */
import { computed, ref, type ComputedRef } from 'vue'
import { localeOf, messagesFor, type Language, type Messages } from '../../../shared/i18n'
import type { MinimapApi } from '../../../shared/contract'

const language = ref<Language>('de')
const messages = computed(() => messagesFor(language.value))

export function currentLanguage(): Language {
  return language.value
}

/** `de-DE` oder `en-US`, für `Intl`. */
export function currentLocale(): string {
  return localeOf[language.value]
}

/** Die Texte der aktuellen Sprache. */
export function m(): Messages {
  return messages.value
}

/** Für `<script setup>`: in der Vorlage als `{{ t.start.title }}`. */
export function useMessages(): ComputedRef<Messages> {
  return messages
}

export function setLanguage(next: Language): void {
  language.value = next
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

/** Einmal beim Start der Oberfläche. */
export function followLanguage(api: Pick<MinimapApi, 'language' | 'app'>): void {
  setLanguage(api.language)
  api.app.onLanguageChanged(setLanguage)
  // Nach „Neu laden“ ist der Wert vom Öffnen des Fensters vielleicht veraltet.
  void api.app.language().then(setLanguage, () => undefined)
}

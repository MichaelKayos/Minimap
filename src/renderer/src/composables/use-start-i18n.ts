/**
 * Die Sprache des Fensters und die Texte der Startseite (performance/11): der Zugang für alles, was die Oberfläche vor
 * dem ersten Bild lädt. Code, der erst mit einer Ansicht nachlädt, nimmt `use-i18n.ts` mit allen Texten; beide folgen
 * derselben Sprache. Zieht der Einstieg `use-i18n.ts` herein, scheitert `npm run budget`.
 *
 * Das Fenster kennt die Sprache beim Laden (`window.minimap.language`); dem Menü folgt `followLanguage`
 * (`use-follow-language.ts`). Für die Texte gilt dieselbe Regel wie dort: nie auf Modulebene in Konstanten ablegen.
 */
import { computed, readonly, ref, type ComputedRef } from 'vue'
import { localeOf, type Language } from '../../../shared/i18n/language'
import { startMessagesFor, type StartMessages } from '../../../shared/i18n/start'

const language = ref<Language>('de')
const messages = computed(() => startMessagesFor(language.value))

/** Die Sprache des Fensters zum Lesen; `setLanguage` ändert sie. */
export const windowLanguage = readonly(language)

export function currentLanguage(): Language {
  return language.value
}

/** `de-DE` oder `en-US`, für `Intl`. */
export function currentLocale(): string {
  return localeOf[language.value]
}

/** Die Texte der Startseite in der aktuellen Sprache. */
export function startText(): StartMessages {
  return messages.value
}

/** Für `<script setup>`: in der Vorlage als `{{ t.start.title }}`. */
export function useStartMessages(): ComputedRef<StartMessages> {
  return messages
}

export function setLanguage(next: Language): void {
  language.value = next
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

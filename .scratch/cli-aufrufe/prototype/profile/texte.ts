/**
 * Die neuen Texte des Blocks „Profile“ im Teil „Aufruf“ (cli-aufrufe/30), de und en. Beim Bau (cli-aufrufe/31) ziehen
 * sie in `src/shared/i18n/de|en/cli-calls.ts` unter `cliCalls.view`. Was der Katalog schon hat, kommt von dort: Namen
 * der Profile (`nativeOptions.profiles`), der Einträge (`cliCalls.entries`), die Folge einer Lockerung
 * (`cliCalls.loosens`), die Warnung bei `full` (`sessionDialogs.newSession.bypassWarning`), die Namen der Modi
 * (`permissionModes`, `geminiModes`) und die Rückfrage an Ort und Stelle (`nativeOptions.fullConfirmation`).
 */
import { computed } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  profiles: 'Profile',
  resetProfiles: 'Profile zurücksetzen',
  ollama: 'Ollama',
  /** Der Wert gilt nur mit der Unterwahl `shell` (Claude-Chat) oder dem Shell-Werkzeug (Codex). */
  withShell: 'mit Shell',
  /** Turn-`full`: die Regeln aus `settings.json` des Nutzers, erst zur Laufzeit bekannt. */
  userRules: 'Nutzerregeln'
}

export type ProfileWords = typeof de

const en: ProfileWords = {
  profiles: 'Profiles',
  resetProfiles: 'Reset profiles',
  ollama: 'Ollama',
  withShell: 'with shell',
  userRules: 'User rules'
}

const WORDS = { de, en }

export const useProfileWords = () => computed(() => WORDS[currentLanguage()])

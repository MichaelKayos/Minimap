// Die neuen Texte des Reiters „Umgebung“, wie sie beim Bau als `nativeEnvironment` in den Katalog
// (src/shared/i18n/de/ und en/) ziehen. Vorhandene Wörter kommen weiter aus dem Katalog der App.
import { computed } from 'vue'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'

const de = {
  tab: 'Umgebung',
  environment: 'Umgebung',
  local: 'Lokal',
  repository: 'Repository',
  instructions: 'Anweisungen',
  add: 'Hinzufügen',
  memory: 'Gedächtnis',
  tasks: 'Hintergrundaufgaben',
  more: (n: number) => `${n} weitere anzeigen`,
  less: 'Weniger anzeigen',
  stop: (title: string) => `${title} stoppen`,
  minutes: (n: number) => (n < 1 ? 'gerade' : n < 60 ? `${n} Min.` : `${Math.floor(n / 60)} Std.`),
  status: { running: 'Läuft', done: 'Fertig', failed: 'Fehlgeschlagen', stopped: 'Gestoppt' },
  kind: { agent: 'Subagent', shell: 'Befehl' },
  files: 'Dateien'
}

const en: typeof de = {
  tab: 'Environment',
  environment: 'Environment',
  local: 'Local',
  repository: 'Repository',
  instructions: 'Instructions',
  add: 'Add',
  memory: 'Memory',
  tasks: 'Background tasks',
  more: (n: number) => `Show ${n} more`,
  less: 'Show less',
  stop: (title: string) => `Stop ${title}`,
  minutes: (n: number) => (n < 1 ? 'now' : n < 60 ? `${n} min` : `${Math.floor(n / 60)} h`),
  status: { running: 'Running', done: 'Done', failed: 'Failed', stopped: 'Stopped' },
  kind: { agent: 'Subagent', shell: 'Command' },
  files: 'Files'
}

export type EnvironmentTexts = typeof de

/** Die Texte der aktuellen Sprache; die Sprache folgt dem Katalog der App. */
export function useEnvironmentTexts() {
  const messages = useMessages()
  return computed(() => (messages.value && currentLanguage() === 'en' ? en : de))
}

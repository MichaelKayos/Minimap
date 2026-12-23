/**
 * Die neuen Texte der Reiter in Einstellungen › Workflow › Vorlagen und des Katalogs „Variablen“ (cli-aufrufe/37),
 * de und en. Beim Bau (38) nach `src/shared/i18n/de|en/workflow/settings.ts` unter `workflow.templates.variables`;
 * die Beschreibungen je Variable stehen schon unter `templateVariables`, die Namen der Einstiege unter
 * `workflow.templates.manage.entryNames`. Bis dahin liest der Entwurf sie mit `useVariableWords()`.
 */
import { computed } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  tabs: { templates: 'Vorlagen', prompts: 'Prompt-Texte', variables: 'Variablen' },
  tabsLabel: 'Vorlagen, Prompt-Texte und Variablen',
  contexts: {
    ticket: 'Ticket',
    feature: 'Feature',
    epic: 'Epic',
    session: 'Session',
    worktree: 'Worktree',
    git: 'Git',
    environment: 'Umgebung',
    app: 'App',
    provider: 'Anbieter'
  },
  /** Orte ohne Einstieg der Vorlagen; die übrigen heißen wie ihr Einstieg. */
  uses: { start: 'Start', setup: 'Einrichtung', 'setup-agents': 'Agenten-Datei', cli: 'Aufruf' },
  columns: { variable: 'Variable', uses: 'Verfügbar in', example: 'Beispiel' },
  required: 'Pflicht',
  alias: 'Alias',
  empty: 'leer',
  more: (lines: number) => (lines === 1 ? '+1 Zeile' : `+${lines} Zeilen`),
  filter: 'Filtern',
  allUses: 'Überall',
  usesFilter: 'Verfügbar in',
  count: (shown: number, total: number) => (shown === total ? `${total} Variablen` : `${shown} von ${total}`),
  noHits: 'Keine Treffer',
  ticket: (title: string) => `Ticket: ${title}`,
  noTicket: 'Kein Ticket gewählt',
  noRepository: 'Kein Git-Repository',
  /** Unter dem Prompt einer Vorlage. */
  inPrompt: 'Variablen',
  unknown: 'unbekannt',
  baustein: 'Baustein'
}

const en: typeof de = {
  tabs: { templates: 'Templates', prompts: 'Prompt texts', variables: 'Variables' },
  tabsLabel: 'Templates, prompt texts and variables',
  contexts: {
    ticket: 'Ticket',
    feature: 'Feature',
    epic: 'Epic',
    session: 'Session',
    worktree: 'Worktree',
    git: 'Git',
    environment: 'Environment',
    app: 'App',
    provider: 'Provider'
  },
  uses: { start: 'Start', setup: 'Setup', 'setup-agents': 'Agents file', cli: 'Invocation' },
  columns: { variable: 'Variable', uses: 'Available in', example: 'Example' },
  required: 'required',
  alias: 'Alias',
  empty: 'empty',
  more: (lines: number) => (lines === 1 ? '+1 line' : `+${lines} lines`),
  filter: 'Filter',
  allUses: 'Everywhere',
  usesFilter: 'Available in',
  count: (shown: number, total: number) => (shown === total ? `${total} variables` : `${shown} of ${total}`),
  noHits: 'No matches',
  ticket: (title: string) => `Ticket: ${title}`,
  noTicket: 'No ticket selected',
  noRepository: 'No Git repository',
  inPrompt: 'Variables',
  unknown: 'unknown',
  baustein: 'Block'
}

const WORDS = { de, en }

/** Die Texte in der Sprache der App; folgt einem Wechsel. */
export const useVariableWords = () => computed(() => WORDS[currentLanguage()])

/**
 * Die neuen Texte des Teils „Aufruf“ (cli-aufrufe/09), de und en. Beim Bau (cli-aufrufe/10) ziehen sie in den Katalog
 * `src/shared/i18n/de|en/cli-calls.ts` unter `cliCalls.view`; die Namen der Einträge (`cliCalls.entries`) und die Folgen
 * einer Lockerung der Profile (`cliCalls.loosens`) stehen dort schon. Bis dahin liest der Entwurf sie mit
 * `useCallWords()`, das der Sprache der App folgt.
 */
import { computed } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  section: 'Aufruf',
  providers: { claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' },
  resetAll: 'Alle zurücksetzen',
  program: 'Programm',
  automatic: 'Automatisch',
  chosen: 'Gewählt',
  path: 'Weg',
  paths: {
    'claude.chat': 'Chat',
    'claude.sealed-review': 'Prüfung ohne Werkzeuge',
    'claude.turn': 'Agenten-Turn',
    'claude.background': 'Hintergrund-Session',
    'claude.background-answer': 'Antwort an Hintergrund-Session',
    'claude.terminal': 'Terminal',
    'claude.sessions': 'Befehle der Sessions',
    'claude.probe': 'Proben',
    'claude.quota': 'Kontingent',
    'claude.commit-suggestion': 'Commit-Vorschlag',
    'codex.chat': 'Chat',
    'codex.probe': 'Proben',
    'codex.terminal': 'Terminal',
    'codex.quota': 'Kontingent',
    'antigravity.turn': 'Agenten-Turn',
    'antigravity.probe': 'Proben',
    'antigravity.terminal': 'Terminal',
    'antigravity.quota': 'Kontingent'
  } as Record<string, string>,
  call: 'Aufruf',
  copy: 'Kopieren',
  copied: 'Kopiert',
  profile: 'Profil',
  inherits: 'Geerbte Variablen',
  inheritsAll: 'Ganze Umgebung',
  inheritsNone: 'Keine',
  values: 'Werte',
  fixedValues: 'Feste Werte',
  remove: 'Entfernen',
  reset: 'Zurücksetzen',
  choose: 'Datei wählen',
  apply: 'Übernehmen',
  add: 'Hinzufügen',
  extra: 'Zusatzargumente',
  variables: 'Zusatzvariablen',
  name: 'Name',
  value: 'Wert',
  secret: 'geheim',
  /** Der Zustand eines Werts als Wort. */
  states: {
    default: 'Vorgabe',
    changed: 'geändert',
    removed: 'entfernt',
    fixed: 'fest',
    perCall: 'je Aufruf',
    unknown: 'unbekannt',
    unchecked: 'nicht prüfbar',
    ready: 'Bereit'
  },
  /** Ein Grund als Wort (`CliCallReason` und `unsaved`), wie im Autopiloten. */
  reasons: {
    'program-missing': 'Programm fehlt',
    'program-incompatible': 'Programm unpassend',
    'flag-locked': 'Flag gesperrt',
    'flag-unknown': 'Flag unbekannt',
    'value-invalid': 'Wert ungültig',
    'path-unsupported': 'Aufruf nicht verfügbar',
    unsaved: 'Nicht gespeichert'
  },
  /** Die eine Zeile mit der Folge, nur wo ein Wert die Isolation lockert (Spec „Sicherheit“). */
  consequences: {
    'setting-sources': 'liest Hooks',
    'strict-mcp-config': 'eigene MCP-Server',
    'disable-all-hooks': 'Hooks laufen',
    'windows-sandbox': 'andere Sandbox'
  }
}

export type CallWords = typeof de

const en: CallWords = {
  section: 'Invocation',
  providers: { claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' },
  resetAll: 'Reset all',
  program: 'Program',
  automatic: 'Automatic',
  chosen: 'Chosen',
  path: 'Path',
  paths: {
    'claude.chat': 'Chat',
    'claude.sealed-review': 'Review without tools',
    'claude.turn': 'Agent turn',
    'claude.background': 'Background session',
    'claude.background-answer': 'Answer to background session',
    'claude.terminal': 'Terminal',
    'claude.sessions': 'Session commands',
    'claude.probe': 'Probes',
    'claude.quota': 'Quota',
    'claude.commit-suggestion': 'Commit suggestion',
    'codex.chat': 'Chat',
    'codex.probe': 'Probes',
    'codex.terminal': 'Terminal',
    'codex.quota': 'Quota',
    'antigravity.turn': 'Agent turn',
    'antigravity.probe': 'Probes',
    'antigravity.terminal': 'Terminal',
    'antigravity.quota': 'Quota'
  },
  call: 'Invocation',
  copy: 'Copy',
  copied: 'Copied',
  profile: 'Profile',
  inherits: 'Inherited variables',
  inheritsAll: 'Whole environment',
  inheritsNone: 'None',
  values: 'Values',
  fixedValues: 'Fixed values',
  remove: 'Remove',
  reset: 'Reset',
  choose: 'Choose file',
  apply: 'Apply',
  add: 'Add',
  extra: 'Extra arguments',
  variables: 'Extra variables',
  name: 'Name',
  value: 'Value',
  secret: 'secret',
  states: {
    default: 'Default',
    changed: 'changed',
    removed: 'removed',
    fixed: 'fixed',
    perCall: 'per call',
    unknown: 'unknown',
    unchecked: 'not checkable',
    ready: 'Ready'
  },
  reasons: {
    'program-missing': 'Program missing',
    'program-incompatible': 'Program incompatible',
    'flag-locked': 'Flag locked',
    'flag-unknown': 'Flag unknown',
    'value-invalid': 'Value invalid',
    'path-unsupported': 'Invocation unavailable',
    unsaved: 'Not saved'
  },
  consequences: {
    'setting-sources': 'reads hooks',
    'strict-mcp-config': 'own MCP servers',
    'disable-all-hooks': 'hooks run',
    'windows-sandbox': 'other sandbox'
  }
}

const WORDS = { de, en }

/** Die Texte des Teils in der Sprache der App; folgt einem Wechsel. */
export const useCallWords = () => computed(() => WORDS[currentLanguage()])

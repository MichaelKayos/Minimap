import type { CallRefusal, SessionRefusal } from '../../cli-calls/types'

/** Warum ein Lauf gar nicht erst begann (`CALL_REFUSALS`), als Wort; dasselbe in Chat, Terminal, Studio und Inbox. */
export const callRefusals = {
  'not-installed': 'Programm fehlt',
  'too-large': 'Prompt zu lang',
  'program-incompatible': 'Programm unpassend',
  'flag-locked': 'Flag gesperrt',
  'flag-unknown': 'Flag unbekannt',
  'value-invalid': 'Wert ungültig',
  'path-unsupported': 'Aufruf nicht verfügbar',
  'account-missing': 'Konto fehlt',
  'account-duplicate': 'Konto doppelt',
  'account-unreachable': 'Konto nicht erreichbar',
  'account-off': 'Konto in diesem Projekt aus',
  'project-unknown': 'Projekt dieses Worktrees nicht feststellbar'
} satisfies Record<CallRefusal, string>

/** Warum ein wartender Lauf des Autopiloten nicht weitergeht (`SESSION_REFUSALS`, agent-inbox/62), als Wort. */
export const sessionRefusals = {
  'session-options-unreadable': 'Startoptionen der Session nicht lesbar',
  'session-bypass': 'Session läuft mit „Alles erlauben“',
  'session-empty': 'Session ohne Verlauf',
  'session-unreachable': 'Session nicht erreichbar'
} satisfies Record<SessionRefusal, string>

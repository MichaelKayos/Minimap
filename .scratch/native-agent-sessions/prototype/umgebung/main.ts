// Reiter „Umgebung“ in der Begleitfläche einer nativen Session: `npm run clickdummy -- native-agent-sessions/umgebung`,
// statisch `npm run clickdummy:build -- native-agent-sessions/umgebung`. Komponenten nur über `root`.
import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Werkplatz.vue'),
  states: {
    offen: 'Umgebung offen, Session im Hauptordner',
    worktree: 'Session in einem Worktree',
    'ohne-aufgaben': 'Keine Aufgaben, keine Dateien',
    chat: 'Begleitfläche eingeklappt'
  },
  edgeCases: {
    'lange-namen': { label: 'Lange Ordner- und Branchnamen' },
    'ohne-git': { label: 'Ordner ohne Git, ohne Anweisungen' }
  },
  hint:
    'Zeilen öffnen Ordner, Branch, Repository, Anweisungen oder Gedächtnis (im Protokoll). ■ stoppt eine Aufgabe. ' +
    '„Last“ zeigt zwölf Worktrees und vierzehn Aufgaben. Unter 820 px liegt die Begleitfläche über dem Chat.',
  host: 'win32',
  language: 'de'
})

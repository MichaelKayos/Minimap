import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  idee: 'Idee beschreiben',
  grilling: 'Grilling: offene Frage',
  entwurf: 'Grilling: Entwurf wächst',
  'entwurf-fertig': 'Entwurf vollständig',
  sessions: 'Sessions, alle Projekte',
  freigabe: 'Chat: Freigabe offen',
  chat: 'Chat: läuft',
  extern: 'Externes Terminal: nur lesen',
  'extern-frage': 'Externes Terminal: wartet auf Antwort',
  terminal: 'Terminal in Minimap',
  neu: 'Neue Session',
  fortsetzen: 'Externe Session in neuem Chat fortsetzen',
  prs: 'Backlog',
  'pr-autopilot': 'Pull Request: Autopilot arbeitet',
  'pr-frage': 'Pull Request: Autopilot braucht dich',
  pr: 'Pull Request: Übersicht',
  'pr-dateien': 'Pull Request: Änderungen',
  'pr-pruefungen': 'Pull Request: Prüfungen',
  'pr-diskussion': 'Pull Request: Diskussion',
  geraet: 'Gerät und Rechte'
}

export const edgeCases: Record<string, EdgeCase> = {
  breit: { label: 'Tablet oder Browser am Rechner (ohne Handyrahmen)' },
  leer: { label: 'Keine Sessions, keine Pull Requests' },
  'ohne-rechte': { label: 'Gerät ohne Zusatzrechte' },
  offline: { label: 'Verbindung verloren' },
  fehler: { label: 'GitHub beim ersten Versuch nicht erreichbar' }
}

export const hint =
  'Der neue Weg: Idee beschreiben, Fragen beantworten, Draft-PR anlegen, an den Autopiloten geben, im Backlog zusehen. ' +
  'Freigabe erteilen, in Chats schreiben und eine Session starten: Der Agent antwortet nach ' +
  'ein paar Sekunden. Externe Sessions sind nur lesbar und lassen sich in einem neuen Chat fortsetzen.'

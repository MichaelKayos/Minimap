export const projects = [
  {
    id: 'start',
    name: 'Minimap',
    branch: 'feature/startseite',
    files: ['StartPage.vue', 'RecentCard.vue', 'start-page.ts', 'spec.md']
  },
  { id: 'ruhig', name: 'Designsystem', branch: 'main', files: [] },
  { id: 'neu', name: 'Spielwiese', branch: '', files: [] }
]

export const sessions = [
  {
    title: 'Projektstart beschleunigen',
    status: 'Braucht dich',
    color: 'needs-you',
    text: 'Soll ich die Session-Liste schon vor den Git-Daten anzeigen?',
    time: '2 Min.'
  },
  {
    title: 'Worktree-Wechsel testen',
    status: 'Läuft',
    color: 'running',
    text: 'Die Tests für den Wechsel zwischen zwei Worktrees laufen.',
    time: '8 Min.'
  },
  {
    title: 'Tastenkürzel dokumentieren',
    status: 'Frei',
    color: 'free',
    text: 'Die Übersicht der Tastenkürzel ist aktualisiert.',
    time: '24 Min.'
  }
]

export const tickets = [
  ['App-Rahmen · 32', 'Projekt beim Öffnen anzeigen'],
  ['Sessions · 18', 'Entwurf beim Wechsel behalten'],
  ['Git · 12', 'Dateien im Diff gruppieren']
]

export const changes = [
  ['10:12', 'Ticket „Entwurf beim Wechsel behalten“ zur Prüfung verschoben', 'Board'],
  ['09:46', 'Worktree „fix/fokus“ zusammengeführt', 'Worktrees'],
  ['09:18', 'Tastenkürzel dokumentiert', 'Sessions']
]

export const preview = [
  ['Todos', '#61', 'Offene Aufgaben'],
  ['Prüfen und Abnehmen', '#68', 'Prüfaufträge'],
  ['Teamräume', '#72', 'Freigaben im Team'],
  ['Agentenfragen', '#75', 'Interaktive Rückfragen'],
  ['Whiteboards', '#79', 'Skizzen zum Projekt'],
  ['Arbeitsstände', '#100', 'Übergaben zwischen Sessions'],
  ['Kontingente', '#107', 'Verfügbarkeit der Anbieter']
]

export function loadData() {
  for (let i = 1; i <= 12; i++) sessions.push({ ...sessions[1]!, title: 'Integrationstest ' + i })
  for (let i = 1; i <= 20; i++) tickets.push(['Tests · ' + i, 'Prüflauf ' + i])
}

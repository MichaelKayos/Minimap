export const nativePlan = {
  title: 'Plan',
  explanation: 'Mit Leserechten untersuchen und bearbeitbare Schritte entwerfen.',
  mode: 'Was möchtest du planen?',
  create: 'Plan erstellen',
  add: 'Schritt hinzufügen',
  remove: 'Schritt entfernen',
  dismiss: 'Plan verwerfen',
  edit: 'Schritt bearbeiten',
  mark: 'Schritt als erledigt markieren',
  completed: (done: number, total: number) => done + ' von ' + total + ' erledigt',
  earlier: 'Nach oben',
  later: 'Nach unten',
  implement: 'Bestätigen und umsetzen',
  choose: 'Wähle die Dateifreigabe oder „Erst fragen“, um offene Schritte umzusetzen.',
  unavailable: 'Diese Session unterstützt nur die Planung. Aktualisiere die Schritte bei Bedarf selbst.',
  invalid: 'Leere Schritte ausfüllen oder entfernen.',
  actionLabel: 'Rechte für die Umsetzung',
  reserved: 'Verwirf diesen Plan, bevor du einen neuen erstellst.',
  discard: 'Plan und Fortschritt verwerfen?',
  cancel: 'Plan behalten',
  done: 'Alle Schritte als erledigt markiert',
  phase: {
    drafting: 'Plan entsteht · nur lesen',
    review: 'Bereit zur Prüfung',
    partial: 'Schritte fehlen. Vergleiche den Plan vor der Freigabe mit der Antwort.',
    implementing: 'Umsetzung läuft',
    reported: 'Agent meldet Abschluss. Prüfe die Schritte.',
    interrupted: 'Unterbrochen. Prüfe die offenen Schritte.',
    failed: 'Auftrag fehlgeschlagen. Prüfe die offenen Schritte.',
    incomplete: 'Prüfe den Fortschritt und markiere erledigte Schritte selbst.',
    unconfirmed: 'Kein bestätigtes Ergebnis. Prüfe den Verlauf.'
  },
  request:
    'Erstelle nur einen Plan. Lies bei Bedarf relevante Projektdateien, ohne etwas zu ändern. Antworte mit einer geordneten Markdown-Checkliste aus höchstens 24 konkreten Schritten, pro Zeile ein Schritt mit "- [ ] ". Plane auch die Prüfung ein. Setze noch nichts um.',
  execute:
    'Setze nur die unten bestätigten, offenen Schritte mit ihren ursprünglichen Nummern um. Fordere jede nötige Freigabe an. Melde nach jedem erledigten Schritt eine eigene Zeile nur mit "- [x] N", wobei N die ursprüngliche Schrittnummer ist. Lasse blockierte oder ungeprüfte Schritte offen. Fasse das Ergebnis am Ende kurz zusammen.'
}

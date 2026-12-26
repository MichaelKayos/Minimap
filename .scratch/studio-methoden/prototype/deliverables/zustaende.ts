// Zustände, Randfälle und Hinweis des Clickdummys Deliverables (studio-methoden/02, M16).
export const states = {
  backlog: 'Studio-Backlog als Liste',
  board: 'Studio-Backlog als Board',
  methode: 'Neues Deliverable: Methodenauswahl',
  angelegt: 'Deliverable angelegt (beschrieben)',
  starten: 'Arbeit starten: Neue Session',
  zuweisen: 'Zuweisen an …',
  halt: 'Schritt mit Halt',
  sequenz: 'Sequenz mit Rückmeldung am Knoten',
  pruefung: 'Zur Prüfung',
  abgenommen: 'Abgenommen mit Fassung',
  fassung: 'Abgenommene Fassung (nur lesen)',
  ableiten: 'Umsetzung ableiten',
  ticket: 'Umsetzungsticket mit Grundlage',
  grundlage: 'Sequenz: Grundlage geändert',
  neuer: 'Deliverable: Neuere Fassung',
  pruefen: 'Prüfen mit … am Artefakt'
}

export const edgeCases = {
  ungueltig: { label: 'Sequenz: Quelle ungültig' },
  keinbereich: { label: 'Kein Projektbereich (project_area fehlt)' },
  lang: { label: 'Sehr langer Titel' },
  leer: { label: 'Keine Deliverables' }
}

export const hint =
  'Links „Deliverables“ mit Plus. „Alle anzeigen“ öffnet das Backlog. Ein Deliverable öffnet als Tab; „Arbeit starten …“, „Weiter“ am Halt, „Ergebnis simulieren“, „Abnehmen“, „Umsetzung ableiten …“. In der Sequenz einen Pfeil anklicken für eine Rückmeldung; „Flow ändern“ und „Sequenz ändern“ simulieren spätere Änderungen. Sessions und Agenten sind simuliert.'

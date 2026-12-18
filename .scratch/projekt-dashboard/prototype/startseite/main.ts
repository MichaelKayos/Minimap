import { mountClickdummy } from '@clickdummy/kit'

import { loadData } from './daten'

await mountClickdummy({
  loadData,
  root: () => import('./Startseite.vue'),
  states: { start: 'Minimap', ruhig: 'Ruhiges Projekt', neu: 'Neuer Ordner', auswahl: 'Noch kein Projekt' },
  edgeCases: {
    unbekannt: { label: 'Session-Status unbekannt' },
    erstbesuch: { label: 'Erster Besuch' },
    ausblick: { label: 'Offene PRs einblenden' }
  },
  hint: 'Projekt wählen, Auftrag eingeben und mit Strg oder Cmd + Enter starten. Enter fügt eine Zeile ein. Alle Ziele und Daten sind simuliert.',
  host: 'win32',
  language: 'de'
})

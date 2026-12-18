import { mountClickdummy } from '@clickdummy/kit'
await mountClickdummy({
  root: () => import('./Handbuch.vue'),
  host: 'win32',
  states: {
    start: 'Handbuch',
    artikel: 'Tutorial',
    suche: 'Suche',
    fallback: 'Englischer Artikel',
    app: 'Arbeitsbereich'
  },
  edgeCases: { leer: { label: 'Keine Suchtreffer' } },
  loadData: () => {},
  hint: 'Suche nach „Ticket“, öffne einen Treffer und springe mit den Pfeilen weiter. Zurück führt zur Arbeit. Dort öffnet das Fragezeichen die Hilfe.'
})

/** Lokale Einrichtung am Beispiel Nordlicht. Alle Zustände leben nur im Clickdummy. */
import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Einrichtung.vue'),
  states: { einrichten: 'Projekt einrichten', offen: 'Arbeitskopie geöffnet', abbruch: 'Abgebrochen' },
  edgeCases: { belegt: { label: 'Arbeitsordner für Luis85 existiert bereits' } },
  hint: 'Ändere den lokalen Namen und vergleiche die Ordner. „Lokal einrichten“ simuliert das Öffnen deiner Arbeitskopie.',
  language: 'de'
})

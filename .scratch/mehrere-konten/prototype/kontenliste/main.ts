// Clickdummy mehrere-konten/05: Einstellungen › Anbieter › Konten und die Kontowahl im Startdialog.
// `npm run clickdummy -- mehrere-konten/kontenliste`, statisch `npm run clickdummy:build -- mehrere-konten/kontenliste`.
// Zustände und Randfälle in zustaende.ts, Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Fenster.vue'),
  // Die Lastdaten (neun Konten mehr) setzt daten.ts selbst über `load`; die leere Funktion schaltet den Schalter frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

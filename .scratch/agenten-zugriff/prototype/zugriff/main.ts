// Clickdummy agenten-zugriff/04: Anfrage, Wort in der Statusleiste, Liste mit „Beenden“, Abschnitt in den
// Einstellungen und Vorschlag „Öffnen“. `npm run clickdummy -- agenten-zugriff/zugriff`, statisch
// `npm run clickdummy:build -- agenten-zugriff/zugriff`. Zustände in zustaende.ts, Hash-Links im README.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Zugriff.vue'),
  // Die Lastdaten (zwölf Zugriffe) wählt der Rahmen selbst über `load` (Zugriff.vue); die leere Funktion schaltet den
  // Schalter im Panel frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

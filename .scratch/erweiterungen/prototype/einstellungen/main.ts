// Clickdummy erweiterungen/06: Einstellungsseite mit der Liste der Erweiterungen, Vertrauensfrage je Ordner, leise
// Meldung nach einem Absturz und abgesicherter Start. `npm run clickdummy -- erweiterungen/einstellungen`, statisch
// `npm run clickdummy:build -- erweiterungen/einstellungen`. Zustände und Randfälle in zustaende.ts, Hash-Links im README.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Einstellungen.vue'),
  states,
  edgeCases,
  // Die Lastdaten (zwanzig Erweiterungen) wählt der Entwurf selbst über `load` (zustaende.ts): Es gibt noch keinen Vertrag
  // für Erweiterungen, also nichts für den Transport. Die leere Funktion schaltet den Schalter im Panel frei.
  loadData: () => {},
  hint,
  host: 'darwin',
  language: 'de'
})

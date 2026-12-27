// Der Pilot der Clickdummy-Werkbank (user-interface/17): die Übersicht der Tastenkürzel aus den echten Komponenten.
// `npm run clickdummy -- hotkeys-anzeigen/uebersicht`, statisch `npm run clickdummy:build -- hotkeys-anzeigen/uebersicht`.
// Zustände `#fenster`, `#offen`, `#filter`, `#keine-treffer`; Randfall `#startseite`; `host=win32|linux`, `lang=en`,
// `&panel`. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Uebersicht.vue'),
  states,
  edgeCases,
  hint,
  // Wie der alte Clickdummy: macOS, Deutsch.
  host: 'darwin',
  language: 'de'
})

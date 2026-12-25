// Clickdummy releases/01: Release-Planung im Feature Backlog (Bahnen je Release, D14 bis D21).
// `npm run clickdummy -- releases/releases-ansicht`, statisch `npm run clickdummy:build -- releases/releases-ansicht`.
// Zustände und Randfälle in zustaende.ts, Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Entwurf.vue'),
  // Die Lastdaten liegen im Entwurf selbst (daten.ts); der Schalter „Last“ im Panel braucht einen Eintrag.
  loadData: () => undefined,
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

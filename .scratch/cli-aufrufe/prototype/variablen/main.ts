// Clickdummy cli-aufrufe/37: Einstellungen › Workflow › Vorlagen mit den Reitern „Vorlagen“, „Prompt-Texte“ und
// „Variablen“, dem Katalog der Vorlagenvariablen. `npm run clickdummy -- cli-aufrufe/variablen`, statisch
// `npm run clickdummy:build -- cli-aufrufe/variablen`. Zustände in zustaende.ts, Hash-Links im README. Komponenten nur
// über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy, useClickdummy } from '@clickdummy/kit'
import { installTemplates } from './daten'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Variablen.vue'),
  data: (sample) => installTemplates(useClickdummy().language)(sample),
  // Die langen Werte setzt der Rahmen selbst (`contextOf` in daten.ts); die leere Funktion schaltet den Schalter frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

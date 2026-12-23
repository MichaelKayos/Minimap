// Clickdummy cli-aufrufe/24: Einstellungen › Workflow › Vorlagen mit den Reitern „Vorlagen“, „Prompt-Texte“ und
// „Variablen“, ausgebaut „Prompt-Texte“. `npm run clickdummy -- cli-aufrufe/prompttexte`, statisch
// `npm run clickdummy:build -- cli-aufrufe/prompttexte`. Zustände in zustaende.ts, Hash-Links im README. Komponenten
// nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy, useClickdummy } from '@clickdummy/kit'
import { installPrompts, setFake } from './daten'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Vorlagen.vue'),
  data: (sample) => {
    setFake(installPrompts(sample, useClickdummy().language))
  },
  // Die Lastdaten setzt der Zustand selbst (`LOAD` in zustaende.ts); die leere Funktion schaltet den Schalter frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

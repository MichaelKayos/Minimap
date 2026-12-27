// Clickdummy cli-aufrufe/30: der Block „Profile“ im Teil „Aufruf“ (Einstellungen › Anbieter), auf dem angenommenen
// Clickdummy 09 (`../aufruf/`). `npm run clickdummy -- cli-aufrufe/profile`, statisch
// `npm run clickdummy:build -- cli-aufrufe/profile`. Zustände in zustaende.ts, Hash-Links im README. Komponenten nur über
// `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy, useClickdummy } from '@clickdummy/kit'
import { installCliCalls } from '../aufruf/daten'
import { setFake } from '../aufruf/fake'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Profile.vue'),
  data: (sample) => {
    const workbench = useClickdummy()
    setFake(installCliCalls(sample, { host: workbench.host, record: workbench.record }))
  },
  // Die Lastdaten setzt der Zustand selbst (`LOAD` in zustaende.ts); die leere Funktion schaltet den Schalter frei.
  loadData: () => {},
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

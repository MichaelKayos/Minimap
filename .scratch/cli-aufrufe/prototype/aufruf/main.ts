// Clickdummy cli-aufrufe/09: Einstellungen › Anbieter › Aufruf, je Anbieter Programm, Weg, Vorschau, Werte,
// Zusatzargumente und Zusatzvariablen. `npm run clickdummy -- cli-aufrufe/aufruf`, statisch
// `npm run clickdummy:build -- cli-aufrufe/aufruf`. Zustände in zustaende.ts, Hash-Links im README. Komponenten nur über
// `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy, useClickdummy } from '@clickdummy/kit'
import { installCliCalls } from './daten'
import { setFake } from './fake'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Aufruf.vue'),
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

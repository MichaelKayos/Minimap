// Clickdummy zu azure-devops/01: Verbinden, Backlog-Seite und Azure-PRs. Zustände in zustaende.ts, Daten in daten.ts.
// `npm run clickdummy -- azure-devops/azure-devops-lesen`. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { data, loadData } from './daten'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Entwurf.vue'),
  data,
  loadData,
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

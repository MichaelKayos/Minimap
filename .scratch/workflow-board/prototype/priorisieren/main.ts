// Clickdummy workflow-board/59: Priorisieren im Feature Backlog (Ziehen, Tastatur, Wort „Autopilot“, Kontextmenü).
// `npm run clickdummy -- workflow-board/priorisieren`, statisch `npm run clickdummy:build -- workflow-board/priorisieren`.
// Zustände und Randfälle in zustaende.ts, Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { install, loadData, repoData } from './daten'
import { edgeCases, hint, states } from './zustaende'

const parts = new Set(location.hash.replace(/^#/, '').split('&'))
const on = (name: string): boolean => parts.has(name)

await mountClickdummy({
  root: () => import('./Priorisieren.vue'),
  data: (sample) => install(sample, repoData(on('lange-namen')), on('lokal') ? 'local' : 'repo', !on('ohne-epics')),
  loadData: (sample) => install(sample, loadData(), on('lokal') ? 'local' : 'repo', !on('ohne-epics')),
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

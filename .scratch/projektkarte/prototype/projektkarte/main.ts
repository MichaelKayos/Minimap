// Clickdummy der Projektkarte (projektkarte/01): `npm run clickdummy -- projektkarte/projektkarte`, statisch
// `npm run clickdummy:build -- projektkarte/projektkarte`. Zustände `#uebersicht`, `#nah`, `#herkunft`, `#braucht-dich`,
// `#liste`; Randfälle `&leer`, `&lange-namen`; `&last`, `&lang=en`, `&panel`. Komponenten nur über `root`.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Projektkarte.vue'),
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

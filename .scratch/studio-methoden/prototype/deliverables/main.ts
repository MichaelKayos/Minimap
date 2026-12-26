// Clickdummy Deliverables (studio-methoden/02): `npm run clickdummy -- studio-methoden/deliverables`,
// statisch `npm run clickdummy:build -- studio-methoden/deliverables`. Komponenten nur über `root`.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Studio.vue'),
  states,
  edgeCases,
  hint,
  host: 'linux',
  language: 'de'
})

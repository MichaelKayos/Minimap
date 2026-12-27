// Clickdummy Designsysteme (design-systems/02): `npm run clickdummy -- design-systems/design-systems`,
// statisch `npm run clickdummy:build -- design-systems/design-systems`. Komponenten nur über `root`.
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

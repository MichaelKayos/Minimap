// Clickdummy „Autopiloten“ (workflows, Plan specs/autopiloten.md): mehrere Autopiloten je Projekt, gestartet von
// Ereignissen des Katalogs. `npm run clickdummy -- workflows/autopiloten`. Zustände und Hash-Links im README.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Autopiloten.vue'),
  states,
  edgeCases,
  loadData: () => undefined,
  hint,
  host: 'win32',
  language: 'de'
})

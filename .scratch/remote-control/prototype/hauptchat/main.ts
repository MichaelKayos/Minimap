// Clickdummy remote-control/38 und 43: der Hauptchat am Rechner und was aus ihm entstand.
// `npm run clickdummy -- remote-control/hauptchat`
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Hauptchat.vue'),
  states,
  edgeCases,
  hint,
  // Die Lastdaten liest Hauptchat.vue über `load`.
  loadData: () => undefined,
  language: 'de'
})

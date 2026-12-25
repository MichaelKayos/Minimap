// Clickdummy: Remote Control auf dem Handy, ausgebaut. `npm run clickdummy -- remote-control/ausbau`
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Fernsteuerung.vue'),
  states,
  edgeCases,
  hint,
  // Die Lastdaten liest steuerung.ts über `load`: Sie laufen nicht über den Transport der App.
  loadData: () => undefined,
  language: 'de'
})

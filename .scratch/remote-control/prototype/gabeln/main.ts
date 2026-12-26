// Clickdummy: Abzweigen als Kern der Handyseite, von der Idee über die Mindmap bis zum Pull Request.
// `npm run clickdummy -- remote-control/gabeln`
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Handy.vue'),
  states,
  edgeCases,
  hint,
  // Die Lastdaten liest Handy.vue über `load`.
  loadData: () => undefined,
  language: 'de'
})

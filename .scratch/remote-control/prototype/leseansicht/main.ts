// Clickdummy: die Leseansicht am Rechner, heute und neu. `npm run clickdummy -- remote-control/leseansicht`
import { mountClickdummy } from '@clickdummy/kit'
import { data, loadData } from './daten'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({ root: () => import('./Leseansicht.vue'), data, loadData, states, edgeCases, hint, language: 'de' })

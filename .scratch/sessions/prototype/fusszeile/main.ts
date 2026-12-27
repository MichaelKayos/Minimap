// Clickdummy sessions/65: einzeilige Kopfzeile und Fußzeile mit den Angaben der Session.
// `npm run clickdummy -- sessions/fusszeile`, statisch `npm run clickdummy:build -- sessions/fusszeile`.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Felder.vue'),
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

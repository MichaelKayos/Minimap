// Clickdummy „Composer, aktueller Stand“ (composer/04): der echte Chat einer Agenten-Session (NativeChat mit Verlauf
// und NativeComposer) und der echte Chat der Inbox (InboxView), mit Beispieldaten im falschen Transport.
// `npm run clickdummy -- composer/aktueller-stand`, statisch `npm run clickdummy:build -- composer/aktueller-stand`.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { data, edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Composer.vue'),
  data,
  // Die Lastdaten stecken in `data`, das den Hash liest; hier steht nur der Schalter.
  loadData: () => undefined,
  states,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

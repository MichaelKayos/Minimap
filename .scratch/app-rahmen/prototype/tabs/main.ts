// Clickdummy app-rahmen/tabs: Tabs im Hauptbereich im echten Fenster der App. `npm run clickdummy -- app-rahmen/tabs`,
// statisch `npm run clickdummy:build -- app-rahmen/tabs`. Zustände in zustaende.ts, Hash-Links im README.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Fenster.vue'),
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

// Clickdummy app-rahmen/83: die neue Seite Einstellungen im echten Fenster der App. `npm run clickdummy --
// app-rahmen/einstellungen-neu`, statisch `npm run clickdummy:build -- app-rahmen/einstellungen-neu`. Zustände, Daten
// und Randfälle in zustaende.ts, Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { data, edgeCases, hint, loadData, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Fenster.vue'),
  data,
  loadData,
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

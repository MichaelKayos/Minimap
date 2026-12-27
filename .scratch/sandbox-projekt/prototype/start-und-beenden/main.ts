// Clickdummy Sandbox-Projekt (sandbox-projekt/01): Startseite mit Sandbox-Projekten und die Rückfrage beim Beenden.
// `npm run clickdummy -- sandbox-projekt/start-und-beenden`, statisch `npm run clickdummy:build -- sandbox-projekt/start-und-beenden`.
// Zustände `#start`, `#leer`, `#verwaist`, `#loeschen`, `#beenden`; Randfälle `&aussen`, `&lange-namen`; `#last` viele Ordner.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Startseite.vue'),
  states,
  edgeCases,
  hint,
  loadData: () => undefined,
  host: 'win32',
  language: 'de'
})

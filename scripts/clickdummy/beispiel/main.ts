// Das Beispiel der Clickdummy-Werkbank (user-interface/14, 15): `npm run clickdummy -- beispiel`. So beginnt jeder
// Clickdummy unter .scratch/<bereich>/prototype/<thema>/main.ts; Komponenten nur über `root`, siehe ../kit.ts.
// Zustände `#start` und `#hinweis`, Randfälle `#lange-namen` und `#keine-orte`, Lastdaten `#last`, Panel `&panel`.
import { mountClickdummy } from '@clickdummy/kit'
import { beispielDaten, beispielRandfaelle, lastDaten } from './daten'

await mountClickdummy({
  root: () => import('./BeispielSeite.vue'),
  data: beispielDaten,
  loadData: lastDaten,
  states: { start: 'Startseite', hinweis: 'Mit Hinweis (Entwurf)' },
  edgeCases: beispielRandfaelle,
  language: 'de'
})

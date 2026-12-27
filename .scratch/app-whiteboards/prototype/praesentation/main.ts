// Clickdummy zum Präsentations-Whiteboard (app-whiteboards/01): zeichnen über der App und ein leeres Whiteboard, beides
// aus der Titelzeile. `npm run clickdummy -- app-whiteboards/praesentation`, statisch mit `clickdummy:build … --app`.
import { mountClickdummy } from '@clickdummy/kit'
import { data, edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Praesentation.vue'),
  data,
  // Die Last steckt in der Zeichnung, nicht in den Antworten: Praesentation.vue fragt `load`.
  loadData: () => undefined,
  states,
  edgeCases,
  hint,
  host: 'win32',
  language: 'de'
})

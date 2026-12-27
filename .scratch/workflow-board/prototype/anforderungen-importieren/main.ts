// Clickdummy workflow-board/61 (gebaut in 62): der Dialog „Anforderungen importieren“ im Feature Backlog.
// `npm run clickdummy -- workflow-board/anforderungen-importieren`, statisch
// `npm run clickdummy:build -- workflow-board/anforderungen-importieren`. Zustände und Randfälle in zustaende.ts,
// Hash-Links im README. Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { answerImport, edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Entwurf.vue'),
  states,
  // Die Antworten von `workflow-import.*`; Lastdaten sind der Randfall „Viele Typen“.
  data: answerImport,
  edgeCases,
  hint,
  host: 'darwin',
  language: 'de'
})

// Die gebaute PR-Seite mit PRs von GitHub und Azure DevOps (azure-devops/06, 07, 12), für Bildschirmfotos.
// `npm run clickdummy -- azure-devops/pull-requests-plattformen`. Komponenten nur über `root`.
import { mountClickdummy } from '@clickdummy/kit'
import { data } from './daten'

await mountClickdummy({
  root: () => import('./Seite.vue'),
  data,
  states: { liste: 'Übersicht' },
  host: 'win32',
  language: 'de'
})

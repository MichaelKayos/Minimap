// Clickdummy entwicklungsmetriken/01: die Seite „Metriken“ der geplanten Kern-Erweiterung.
// `npm run clickdummy -- entwicklungsmetriken/seite`. Zustände und Hash-Links im README.
import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Metriken.vue'),
  data: () => {},
  // 26 volle Wochen, erfunden; Metriken.vue liest `load`.
  loadData: () => {},
  states: {
    seite: 'Seite mit Stand',
    verlauf: 'Verlauf einer Metrik offen',
    zuordnung: 'Zuordnung bestätigen',
    'ohne-github': 'Projekt ohne GitHub',
    erstmals: 'Noch nie abgerufen',
    laedt: 'Abruf läuft'
  },
  edgeCases: { abgemeldet: { label: 'GitHub CLI nicht angemeldet', data: () => {} } },
  language: 'de',
  hint: 'Eine Zeile öffnet ihren Verlauf; Pfeiltasten wählen die Woche. „Zuordnung“ zeigt die Änderung an ENVIRONMENT.md.'
})

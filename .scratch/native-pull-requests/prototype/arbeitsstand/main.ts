import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Flow.vue'),
  states: {
    start: 'Arbeitsstand',
    neu: 'Neuer Arbeitsstand',
    liste: 'Pull Requests',
    detail: 'PR-Detail',
    pilot: 'Autopilot',
    review: 'Geführter Review',
    archiv: 'Archiv'
  },
  edgeCases: { offline: { label: 'GitHub offline', data: () => {} } },
  language: 'de',
  hint: 'CSV-Format öffnen, den Firmennamen korrigieren lassen, nachprüfen und mergen. Alle Daten sind simuliert.'
})

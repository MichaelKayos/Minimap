import { mountClickdummy } from '@clickdummy/kit'
await mountClickdummy({
  root: () => import('./Chief.vue'),
  states: {
    start: 'Chief of Staff',
    orchestrator: 'Orchestrator beauftragen',
    direkt: 'Direktnachricht',
    neu: 'Subsession',
    council: 'Council',
    autonom: 'Delegation'
  },
  edgeCases: { ausfall: { label: 'Migration antwortet nicht' } },
  hint: 'Die drei Vorschläge bereiten einen Entwurf vor. Mit @ findest du Sessions. Alle Antworten sind simuliert.',
  language: 'de',
  host: 'win32'
})

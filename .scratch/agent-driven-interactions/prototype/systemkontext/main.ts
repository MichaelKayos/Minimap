// Clickdummy: das neue Layout des Systemkontexts als Bild für den Agenten.
// `npm run clickdummy -- agent-driven-interactions/systemkontext`; Zustände, Randfälle und Hash-Links im README.
import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Systemkontext.vue'),
  loadData: () => undefined, // die Lastdaten stehen in modelle.ts
  states: {
    bild: 'Bild, hell',
    'bild-dunkel': 'Bild, dunkel'
  },
  edgeCases: {
    'lange-namen': { label: 'Lange Namen' },
    'ein-nachbar': { label: 'Ein Nachbar' },
    untereinander: { label: 'Nachbarn untereinander verbunden' }
  },
  language: 'de',
  hint: 'Der Zustand wechselt zwischen hell und dunkel. Lastdaten zeigen 18 Nachbarn.'
})

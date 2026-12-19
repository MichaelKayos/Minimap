// Clickdummy ollama-integration/03: Ollama im Dialog „Neue Session“ und die Ollama-Session im echten nativen Chat.
// `npm run clickdummy -- ollama-integration/ollama`, statisch `npm run clickdummy:build -- ollama-integration/ollama`.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts. Hash-Links im README.
import { mountClickdummy } from '@clickdummy/kit'
import { installChat } from './daten'

await mountClickdummy({
  root: () => import('./Ollama.vue'),
  data: installChat('open'),
  // Viele Modelle mit langen Namen; Ollama.vue gibt `load` an die Modellliste weiter (modelle.ts).
  loadData: () => {},
  states: {
    start: 'Neue Session: bereit',
    'nicht-installiert': 'Neue Session: nicht installiert',
    'laeuft-nicht': 'Neue Session: läuft nicht',
    'keine-modelle': 'Neue Session: keine Modelle',
    'ohne-werkzeuge': 'Neue Session: kein Modell mit Werkzeugen',
    chat: 'Chat mit Freigabe'
  },
  edgeCases: {
    absturz: { label: 'Ollama stürzt im Lauf ab', data: installChat('crash') },
    'kontext-voll': { label: 'Kontext voll', data: installChat('full') },
    'nur-chat': { label: 'Modell ohne Werkzeuge (Nur Chat)' }
  },
  hint: 'Zustände oben wählen die Szene. Im Chat wartet eine Dateiänderung auf Freigabe: „Einmal erlauben“, „Für diese Session erlauben“ oder „Ablehnen“. Alle Antworten sind simuliert.',
  host: 'linux',
  language: 'de'
})

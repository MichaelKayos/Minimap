import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  rechner: 'Rechner: Hauptchat',
  'rechner-liste': 'Rechner: Abzweigungen offen',
  'rechner-session': 'Rechner: abgezweigte Session',
  'rechner-neu': 'Rechner: noch kein Hauptchat',
  handy: 'Handy: Hauptchat',
  'handy-liste': 'Handy: Abzweigungen offen',
  'handy-session': 'Handy: abgezweigte Session'
}

export const edgeCases: Record<string, EdgeCase> = {
  verlauf: { label: 'Variante B: Abzweigungen als Zeilen im Verlauf' },
  keine: { label: 'Hauptchat ohne Abzweigungen' }
}

export const hint =
  'Links in der Seitenleiste steht „Chat“ fest über den Sessions. Der Knopf im Kopf zeigt, was aus dem Hauptchat ' +
  'entstand; eine abgezweigte Session führt über „aus Chat“ zurück.'

import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  laeuft: 'Im Terminal, läuft',
  frage: 'Im Terminal, wartet auf Antwort',
  vscode: 'In VS Code',
  beendet: 'Beendet'
}
export const edgeCases: Record<string, EdgeCase> = { heute: { label: 'Heutiger Stand zum Vergleich' } }
export const hint = 'Der Schalter „Heutiger Stand“ zeigt dieselbe Session in der Leseansicht, wie sie jetzt ist.'

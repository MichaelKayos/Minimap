/**
 * Zustände und Randfälle des Clickdummys „Fußzeile“ (sessions/65). Die Zahlen sind erfunden (daten.ts) und gehen
 * nicht über den Transport; darum gibt es keine Lastdaten, der Zustand „vier“ steht für viele Felder.
 */
import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  geteilt: 'Zwei Felder nebeneinander',
  eins: 'Ein Feld',
  eingeklappt: 'Fußzeilen eingeklappt',
  'braucht-dich': 'Eine Session braucht dich',
  startet: 'Neue Session startet',
  beendet: 'Beendete Session',
  vier: 'Vier Felder, schmal'
}

export const edgeCases: Record<string, EdgeCase> = {
  'limit-knapp': { label: 'Session-Limit fast erschöpft (92 %)' },
  'ohne-zahlen': { label: 'Ohne Kontext, Limits und Kosten (keine Quelle)' },
  'lange-namen': { label: 'Lange Titel und Worktree-Namen' },
  'ohne-claude-statuszeile': { label: 'Terminal ohne Statuszeile von Claude Code' }
}

export const hint =
  'Kopfzeile in einer Zeile, Angaben in der Fußzeile unter dem Terminal. Der Pfeil rechts in der Fußzeile klappt ' +
  'sie auf eine Zeile ein. Das Terminal ist nachgebildet; seine untersten Zeilen sind die Statuszeile von Claude Code.'

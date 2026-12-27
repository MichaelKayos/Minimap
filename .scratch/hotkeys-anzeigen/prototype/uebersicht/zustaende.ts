/**
 * Zustände und Randfälle des Piloten (user-interface/17), wie im alten clickdummy.html (`#open`, `#q=shift`, `#q=zzz`).
 * Die Kürzel selbst kommen aus dem echten Befehls-Register und dem Katalog (`src/shared/key-overview.ts`), nicht aus
 * Daten des Clickdummys; darum gibt es keine Lastdaten.
 */
import { contract } from '@src/shared/contract'
import type { EdgeCase } from '@clickdummy/kit'

/** Das Fenster ohne Übersicht. */
export const closedState = 'fenster'

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  [closedState]: 'Fenster, Übersicht zu',
  offen: 'Übersicht offen (Menü Hilfe → Tastenkürzel)',
  filter: 'Filter „shift“',
  'keine-treffer': 'Keine Treffer („zzz“)'
}

const queries: Record<string, string> = { filter: 'shift', 'keine-treffer': 'zzz' }

/** Was im Filter steht, wenn der Zustand die Übersicht öffnet. */
export const queryOf = (state: string): string => queries[state] ?? ''

export const edgeCases: Record<string, EdgeCase> = {
  // Die Startseite zeigt nur die Kürzel, die dort gelten (Spec „Grenzen“).
  startseite: {
    label: 'Fenster der Startseite',
    data: ({ answer }) => answer(contract.app.environment, () => null)
  }
}

/** Wie man den Piloten durchklickt; steht im Panel „Prototyp“, nicht in der App. */
export const hint =
  '? im Fenster öffnet die Übersicht; im Filter der Seitenleiste, in einem Feld oder Terminal ist es ein Zeichen. ' +
  'Cmd+/ (macOS) bzw. F1 steht für die Taste des Menüs und geht überall. Esc leert zuerst den Filter, dann schließt es.'

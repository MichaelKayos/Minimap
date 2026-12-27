/**
 * Ein Prototyp und sein Designsystem (design-systems/09, D11, D12, D17, D18,
 * D21, D27, D30, D33): die Leiste am Prototyp, „Übernehmen“ mit Vorschau und
 * Ergebniszeile, „Ignorieren“ mit „Rückgängig“ und der Dialog „Designsystem wählen“.
 */
import { countLine } from '../count-line'

export const designSystemApply = {
  label: 'Designsystem',
  none: 'Kein Designsystem',
  changed: 'Designsystem geändert',
  choose: 'Wählen …',
  apply: 'Übernehmen',
  ignore: 'Ignorieren',
  ignored: 'Ignoriert',
  undo: 'Rückgängig',
  applyAll: (n: number) => `Auf alle übernehmen (${n})`,
  /** „2 gesendet · 2 warten · 1 ohne Session“; was nicht angelegt wurde, steht am Ende. */
  result: (sent: number, waiting: number, skipped: number, failed: number) =>
    countLine([
      [sent, 'gesendet'],
      [waiting, ['wartet', 'warten']],
      [skipped, 'ohne Session'],
      [failed, 'nicht gesendet']
    ]),
  preview: {
    heading: (n: number) => (n === 1 ? 'Übernehmen' : `Übernehmen (${n})`),
    plan: { send: 'senden', enqueue: 'einreihen', resume: 'fortsetzen und senden', skip: 'ohne Session' },
    confirm: (n: number) => (n === 1 ? 'Auftrag senden' : `${n} Aufträge senden`)
  },
  chooseDialog: { title: 'Designsystem wählen', submit: 'Wählen', current: 'aktuell' },
  /** Warum Wählen, Ignorieren oder Rückgängig nicht ging, als Wort. */
  reasons: { changed: 'Prototyp inzwischen geändert', gone: 'Nicht mehr da', other: 'Nicht gespeichert' }
}

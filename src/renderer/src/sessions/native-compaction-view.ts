/**
 * Was die Kontextanzeige zur nativen Verdichtung sagt (M15, Ticket 71): die Sperre als Wort und je
 * Eintrag des Protokolls Zeitpunkt, Herkunft, Ausgang und die Werte davor und danach. Ein fehlender
 * Wert ist „Unbekannt“, nie null; eine Schätzung heißt „Geschätzt“ und ergibt keinen Prozentwert (S-47).
 * Ein unklarer Ausgang sagt, dass nichts automatisch wiederholt wird (S-53).
 */
import type { Messages } from '../../../shared/i18n'
import type { CompactionBlock, CompactionRecord } from '../../../shared/sessions/native-compaction'

type Words = Messages['nativeCompaction']

/** Die Sperre als Satzteil; ohne Sperre nichts. */
export function compactionStatus(block: CompactionBlock | undefined, words: Words): string | undefined {
  if (!block) return undefined
  if (block === 'unsupported') return words.unsupported
  // Nach unklarem Ausgang entscheidet der Nutzer; nichts wiederholt den Auftrag von selbst (S-53).
  const status = words.blocked(words.blocks[block])
  return block === 'unclear' ? `${status} · ${words.noRetry}` : status
}

function share(usage: CompactionRecord['before'], words: Words) {
  if (usage?.origin === 'estimated') return words.estimated
  return usage?.origin === 'reported' ? `${Math.round((usage.used / usage.limit) * 100)} %` : words.unknown
}

/** Eine Zeile des Protokolls, etwa „4. Dez. 2026, 14:05 · Anbieter · Abgeschlossen · 91 % → Unbekannt“. */
export function compactionLine(record: CompactionRecord, words: Words, time: (at: number) => string): string {
  const values = `${share(record.before, words)} → ${share(record.after, words)}`
  const state = words.states[record.state]
  const outcome = record.state === 'uncertain' ? [state, words.noRetry] : [state]
  return [time(record.at), words.triggers[record.trigger], ...outcome, values].join(' · ')
}

/** Die jüngsten Einträge zuerst. */
export const recentCompactions = (log: readonly CompactionRecord[], count = 5): CompactionRecord[] =>
  log.slice(-count).reverse()

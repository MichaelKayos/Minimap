/**
 * Die sichtbare Einordnung unter einer Summe (kosten/06): worauf der Betrag beruht (API-Preise
 * oder eigene, mit Stand), dass ein Abo ihn nicht kostet, gemeldete Beträge (Listenpreis,
 * Hintergrundaufrufe, ganze Sessions, Modelle ohne Preis bei Claude Code), Abzweigungen mit
 * Ursprung, Tokens ohne Preis und laufende Sessions. Jede Zeile nur, wenn sie zutrifft.
 */
import { m } from '../composables/use-i18n'
import { formatDay, formatTokens } from './format'

export interface BasisFlags {
  /** Die Preise der Schätzung, `asOf` als `JJJJ-MM-TT`; fehlt, wenn kein Token einen Preis hat. */
  prices?: { custom: boolean; asOf: string }
  /** Sessions mit gemeldetem Betrag. */
  reportedSessions?: number
  /** Der Zeitraum nimmt nur einige Tage: Gemeldete Beträge zählen trotzdem ganze Sessions. */
  reportedWhole?: true
  /** `cost-state` meldet `hasUnknownModelCost`: Claude Code kennt für ein Modell keinen Preis. */
  unknownModelCost?: true
  /** Abzweigungen, deren gemeldeter Betrag den unbekannten Ursprung enthält. */
  includesOrigin?: number
  /** Tokens ohne Preis und ihre Modelle (`id` für „Preis eintragen“, `name` zum Lesen); `all`: kein Token hat einen. */
  unknown?: { tokens: number; models: readonly { id: string; name: string }[]; all: boolean }
  /** Diese Session läuft (`this`), eine der Summe (`one`) oder mehrere (`many`). */
  running?: { kind: 'this' } | { kind: 'one'; title: string } | { kind: 'many'; count: number }
}

interface BasisLine {
  key: 'prices' | 'reported' | 'origin' | 'unknown' | 'running'
  text: string
  /** Das Modell, für das die Zeile „Preis eintragen“ anbietet. */
  enterPrice?: string
}

export function basisLines(flags: BasisFlags): BasisLine[] {
  const words = m().costs.basis
  const lines: BasisLine[] = []
  if (flags.prices) {
    const source = flags.prices.custom ? words.customPrices : words.apiPrices
    lines.push({
      key: 'prices',
      text: `${words.estimated(source, formatDay(flags.prices.asOf, 'long'))} ${words.subscription}`
    })
  }
  if (flags.reportedSessions) lines.push({ key: 'reported', text: reportedText(flags, flags.reportedSessions) })
  if (flags.includesOrigin) lines.push({ key: 'origin', text: words.includesOrigin(flags.includesOrigin) })
  const unknown = unknownLine(flags.unknown)
  if (unknown) lines.push(unknown)
  if (flags.running) lines.push({ key: 'running', text: runningText(flags.running) })
  return lines
}

function reportedText(flags: BasisFlags, sessions: number): string {
  const words = m().costs.basis
  const parts = [words.reported(sessions)]
  if (flags.reportedWhole) parts.push(words.reportedWhole)
  if (flags.unknownModelCost) parts.push(words.unknownModelCost)
  return parts.join(' ')
}

function unknownLine(unknown: BasisFlags['unknown']): BasisLine | undefined {
  if (!unknown || unknown.tokens <= 0) return undefined
  const words = m().costs.basis
  const models = unknown.models.map((model) => model.name).join(', ')
  const tokens = formatTokens(unknown.tokens)
  const text = unknown.all ? words.unknownAll(tokens, models) : words.unknownPart(tokens, models)
  const model = unknown.models[0]?.id
  return model === undefined ? { key: 'unknown', text } : { key: 'unknown', text, enterPrice: model }
}

function runningText(running: NonNullable<BasisFlags['running']>): string {
  const words = m().costs.basis
  if (running.kind === 'one') return words.runningOne(running.title)
  return running.kind === 'many' ? words.runningMany(running.count) : words.running
}

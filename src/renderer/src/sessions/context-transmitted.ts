/**
 * Was eine Session tatsächlich übermittelt hat (M15, Ticket 65; D07, D14, D40, ADR 0029, ADR 0031),
 * ohne DOM: aus den Verwendungsnachweisen von Grundkontext (58) und Wissensquellen (63), getrennt in
 * Entwurf (angehängt oder bestätigt, noch nicht gesendet), Grundkontext und nachgeladene Inhalte.
 *
 * Übermittelt ist nicht dasselbe wie heute im Kontext enthalten (P1-06): Die Liste sagt nichts über
 * die aktuelle Belegung und bleibt darum nach Modellwechsel oder Verdichtung richtig. Offene
 * Vormerkungen zählen nie, ungewisse nie als übermittelt. Einen Umfang kennt nur der ungesendete
 * Entwurf, dessen Text feststeht; für Gesendetes ist keiner belegt, er bleibt unbekannt, statt ihn
 * aus heutigen Inhalten oder Differenzen der Messung nachzurechnen. Inhalte zeigt die Liste nie.
 */
import type { Messages } from '../../../shared/i18n/de'
import type { ContextUse } from '../../../shared/work-contexts/session-links'
import type { SourcesView } from '../../../shared/work-contexts/sources'

type Words = Messages['contextTransmitted']

/** Geschätzt nur aus feststehendem Text; sonst unbekannt. */
type Amount = { kind: 'estimated'; tokens: number } | { kind: 'unknown' }

interface TransmittedItem {
  key: string
  role: 'base' | 'loaded'
  stage: 'draft' | 'sent' | 'unclear'
  contextId: string
  /** Fehlt, wenn der Stand hier nicht (mehr) bekannt ist. */
  title?: string | undefined
  revision: number
  /** Wie viele Abschnitte nachgeladen wurden; ihre Namen und Inhalte bleiben draußen. */
  sections?: number
  /** Die heutige Fassung, wenn sie neuer ist als die zuletzt übermittelte. */
  newer?: number | undefined
  revoked: boolean
  /** Ein übermittelter Abschnitt ist heute privat; Gesendetes gilt nicht als zurückgeholt (S-37). */
  withdrawn?: true
  amount: Amount
  at?: number
}

export interface Transmitted {
  draft: TransmittedItem[]
  base: TransmittedItem[]
  loaded: TransmittedItem[]
}

export interface TransmittedInput {
  session: string
  /** Die Verwendungen des Grundkontexts aller Sessions des Projekts. */
  uses: readonly ContextUse[]
  /** Der angehängte, unveränderte und noch nicht gesendete Grundkontext mit seinem Text. */
  attached?: { contextId: string; revision: number; text: string } | undefined
  /** Stände, deren Freigabe für diese Session widerrufen ist. */
  revoked: ReadonlySet<string>
  /** Die Wissensquellen dieser Session. */
  sources: SourcesView
  contexts: readonly { id: string; title: string; revision: number }[]
}

/** Grob vier Zeichen je Token, auf zwei Stellen gerundet: eine Schätzung, kein Messwert. */
export function estimateTokens(text: string): number {
  const tokens = Math.ceil(text.length / 4)
  if (tokens < 100) return tokens
  const step = 10 ** (Math.floor(Math.log10(tokens)) - 1)
  return Math.round(tokens / step) * step
}

interface Use {
  contextId: string
  revision: number
  outcome: 'pending' | 'sent' | 'unclear'
  at: number
  sections?: readonly string[]
}

/**
 * Je Stand und Fassung ein Eintrag, die neueste zuerst: übermittelt, sobald ein Versand angenommen
 * wurde, sonst ungewiss. Die neuere heutige Fassung steht nur am jüngsten Eintrag eines Stands.
 */
function collapse(
  role: TransmittedItem['role'],
  uses: readonly Use[],
  facts: (contextId: string) => {
    title?: string | undefined
    current?: number | undefined
    revoked: boolean
    withdrawn?: boolean
  }
): TransmittedItem[] {
  const groups = new Map<string, Use[]>()
  for (const use of uses) {
    if (use.outcome === 'pending') continue
    const key = `${use.contextId}:${use.revision}`
    groups.set(key, [...(groups.get(key) ?? []), use])
  }
  const items = [...groups.entries()].map(([key, group]): TransmittedItem => {
    const sent = group.some((use) => use.outcome === 'sent')
    const counted = group.filter((use) => !sent || use.outcome === 'sent')
    const { contextId, revision } = group[0]!
    const { title, revoked, withdrawn } = facts(contextId)
    const sections = role === 'loaded' ? new Set(counted.flatMap((use) => use.sections ?? [])).size : undefined
    return {
      key: `${role}:${key}`,
      role,
      stage: sent ? 'sent' : 'unclear',
      contextId,
      title,
      revision,
      ...(sections === undefined ? {} : { sections }),
      revoked,
      ...(withdrawn && !revoked && { withdrawn: true as const }),
      amount: { kind: 'unknown' },
      at: Math.max(...counted.map((use) => use.at))
    }
  })
  items.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
  const seen = new Set<string>()
  for (const item of items) {
    if (seen.has(item.contextId)) continue
    seen.add(item.contextId)
    const current = facts(item.contextId).current
    if (current !== undefined && current > item.revision) item.newer = current
  }
  return items
}

/** Entwurf, Grundkontext und nachgeladene Inhalte einer Session. */
export function transmitted(input: TransmittedInput): Transmitted {
  const { session, sources } = input
  const context = (contextId: string) => input.contexts.find((item) => item.id === contextId)
  const base = collapse(
    'base',
    input.uses.filter((use) => use.session === session),
    (contextId) => ({
      title: context(contextId)?.title,
      current: context(contextId)?.revision,
      revoked: input.revoked.has(contextId)
    })
  )
  const own = sources.sources.filter((source) => source.session === session)
  const loadedFacts = (contextId: string) => {
    const linked = own.find((source) => source.contextId === contextId)
    const candidate = sources.candidates.find((item) => item.id === contextId)
    return {
      title: linked?.title ?? candidate?.title,
      current: linked?.current ?? candidate?.revision,
      revoked: linked?.grant === 'revoked',
      withdrawn: !!linked?.withdrawn?.length
    }
  }
  // Auch entfernte Quellen behalten ihre Verwendungen; unbekannte bleiben ohne Titel.
  const loaded = collapse(
    'loaded',
    sources.uses.filter((use) => use.session === session),
    loadedFacts
  )
  return { draft: drafts(input), base, loaded }
}

/** Angehängt oder bestätigt, noch nicht gesendet; ein Widerruf lässt nichts davon stehen. */
function drafts(input: TransmittedInput): TransmittedItem[] {
  const items: TransmittedItem[] = []
  const { attached } = input
  if (attached && !input.revoked.has(attached.contextId))
    items.push({
      key: `draft:base:${attached.contextId}`,
      role: 'base',
      stage: 'draft',
      contextId: attached.contextId,
      title: input.contexts.find((item) => item.id === attached.contextId)?.title,
      revision: attached.revision,
      revoked: false,
      amount: { kind: 'estimated', tokens: estimateTokens(attached.text) }
    })
  for (const source of input.sources.sources) {
    if (source.session !== input.session || source.grant !== 'live' || !source.prepared) continue
    items.push({
      key: `draft:loaded:${source.contextId}`,
      role: 'loaded',
      stage: 'draft',
      contextId: source.contextId,
      title: source.title,
      revision: source.prepared.revision,
      sections: source.prepared.sections.length,
      revoked: false,
      amount: { kind: 'unknown' }
    })
  }
  return items
}

/** Fassung, Stufe, Abschnitte, neuere Fassung und Widerruf als Wörter. */
export function transmittedLine(item: TransmittedItem, words: Words): string {
  const parts = [`V${item.revision}`, words.stages[item.stage]]
  if (item.sections !== undefined) parts.push(words.sections(item.sections))
  if (item.newer !== undefined) parts.push(words.newer(item.newer))
  if (item.revoked) parts.push(words.revoked)
  else if (item.withdrawn) parts.push(words.withdrawn)
  return parts.join(' · ')
}

/** Der Umfang: geschätzt gekennzeichnet oder unbekannt, nie als Messwert. */
export function amountLine(amount: Amount, words: Words, format: (value: number) => string): string {
  return amount.kind === 'estimated' ? words.estimated(format(amount.tokens)) : words.unknown
}

/**
 * Übermittelt, Belegt und Abgerechnet als drei getrennte Werte (S-48, 65.2). Jeder stammt aus seiner
 * eigenen Quelle und wird nie aus einem anderen oder aus Differenzen errechnet. Belegung und Abrechnung
 * meldet kein Anbieter je Arbeitsstand: Sie bleiben unbekannt.
 */
export function consumption(
  item: TransmittedItem,
  words: Words,
  format: (value: number) => string
): { key: 'transmitted' | 'occupied' | 'billed'; label: string; value: string }[] {
  const { values } = words
  const transmitted = item.amount.kind === 'estimated' ? words.estimated(format(item.amount.tokens)) : values.unknown
  return [
    { key: 'transmitted', label: values.transmitted, value: transmitted },
    { key: 'occupied', label: values.occupied, value: values.unknown },
    { key: 'billed', label: values.billed, value: values.unknown }
  ]
}

/** Was das Eingabefeld über den Grundkontext der Session weiß (`composer` im Store aus 58). */
interface Shown {
  kind: string
  link?: { contextId: string; attached?: { revision: number } | undefined }
  relation?: { kind: string }
  preview?: { text: string } | undefined
}

/** Der ungesendete Anhang nur, solange er unverändert bestätigbar ist; ein Widerruf geht vor. */
export function baseOf(shown: Shown): Pick<TransmittedInput, 'attached' | 'revoked'> {
  const { link, relation, preview } = shown
  if (!link) return { revoked: new Set() }
  if (relation?.kind === 'revoked') return { revoked: new Set([link.contextId]) }
  const attached =
    relation?.kind === 'attached' && link.attached && preview
      ? { contextId: link.contextId, revision: link.attached.revision, text: preview.text }
      : undefined
  return { attached, revoked: new Set() }
}

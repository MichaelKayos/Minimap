/**
 * Geld und Tokens einer Menge von Summen (kosten/06, 07): je Summe der geschätzte
 * Betrag aus der Preistabelle (`estimateBucket`) mit dem Provider ihrer Session.
 * Eine Summe ohne Preis trägt ihre Tokens zu „ohne Preis“ bei und ihr Modell zu
 * den Modellen ohne Preis, nie eine 0 zum Betrag. Gerechnet wird je Session, weil
 * der Provider an der Session hängt und `sumSessions` ihn nicht mehr kennt.
 */
import type { TokenCounts, UsageBucket } from '../../../shared/claude-data/usage-sums'
import type { CostData } from '../../../shared/costs/cost-data'
import { estimateBucket, modelKey, type PriceTable } from '../../../shared/costs/estimate'
import { BUILT_IN_PRICES } from '../../../shared/costs/prices'
import { amountOf, shareRatio, type CostAmount } from './format'

export interface CostMoney {
  /** Der geschätzte Betrag der Summen mit Preis, in US-Dollar. */
  usd: number
  /** Alle Tokens: Eingabe, Ausgabe, Cache schreiben und lesen. */
  tokens: number
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
  tokensWithoutPrice: number
  /** Die Modelle ohne Preis (`modelKey`), jedes einmal, in der Folge ihres ersten Auftretens. */
  unknownModels: string[]
  /** Ein eigener Preis (`prices.json`) floss in den Betrag ein. */
  ownPrices: boolean
}

export function noMoney(): CostMoney {
  return {
    usd: 0,
    tokens: 0,
    input: 0,
    output: 0,
    cacheWrite: 0,
    cacheRead: 0,
    tokensWithoutPrice: 0,
    unknownModels: [],
    ownPrices: false
  }
}

/** Die Tabelle der Schätzung: eigene Preise vor den eingebauten. */
export function priceTableOf(data: Pick<CostData, 'prices'>): PriceTable {
  return { own: data.prices.own, builtIn: BUILT_IN_PRICES }
}

/** Alle Tokens einer Summe; Websuche und Abruf sind Anfragen, keine Tokens. */
function tokenTotal(tokens: TokenCounts): number {
  return tokens.input + tokens.output + tokens.cacheWrite5m + tokens.cacheWrite1h + tokens.cacheRead
}

/** Geld und Tokens einer Summe. */
export function bucketMoney(table: PriceTable, bucket: UsageBucket, provider: string): CostMoney {
  const { tokens } = bucket
  const money: CostMoney = {
    ...noMoney(),
    tokens: tokenTotal(tokens),
    input: tokens.input,
    output: tokens.output,
    cacheWrite: tokens.cacheWrite5m + tokens.cacheWrite1h,
    cacheRead: tokens.cacheRead
  }
  const estimate = estimateBucket(table, bucket, provider)
  if (estimate.kind === 'estimated') {
    money.usd = estimate.usd
    money.ownPrices = estimate.entry.own === true
  } else {
    money.tokensWithoutPrice = money.tokens
    money.unknownModels = [modelKey(bucket.model)]
  }
  return money
}

/** Die Modelle ohne Preis in allen Summen des Stoffs (`modelKey`), für den Dialog „Preise konfigurieren“ (kosten/08). */
export function unpricedModels(data: Pick<CostData, 'prices' | 'sessions'>): string[] {
  const table = priceTableOf(data)
  const money = noMoney()
  for (const { own, subagents, route } of data.sessions)
    for (const bucket of [...own, ...subagents]) addMoney(money, bucketMoney(table, bucket, route.provider))
  return money.unknownModels
}

/** Zählt `added` zu `into` hinzu. */
export function addMoney(into: CostMoney, added: CostMoney): void {
  into.usd += added.usd
  into.tokens += added.tokens
  into.input += added.input
  into.output += added.output
  into.cacheWrite += added.cacheWrite
  into.cacheRead += added.cacheRead
  into.tokensWithoutPrice += added.tokensWithoutPrice
  for (const model of added.unknownModels) if (!into.unknownModels.includes(model)) into.unknownModels.push(model)
  if (added.ownPrices) into.ownPrices = true
}

/** Der Betrag zum Anzeigen: bekannt, teils unbekannt oder ganz ohne Preis. */
export function moneyAmount(money: CostMoney): CostAmount {
  return amountOf(money.usd, money.tokensWithoutPrice, money.tokens)
}

/**
 * Der Anteil von `part` an `whole`, gemessen am Betrag; hat das Ganze keinen
 * bekannten Betrag, an den Tokens.
 */
export function moneyShare(part: CostMoney, whole: CostMoney): number {
  return whole.usd > 0 ? shareRatio(part.usd, whole.usd) : shareRatio(part.tokens, whole.tokens)
}

/** Größerer Betrag zuerst, bei gleichem mehr Tokens. */
export function byMoney(a: CostMoney, b: CostMoney): number {
  return b.usd - a.usd || b.tokens - a.tokens
}

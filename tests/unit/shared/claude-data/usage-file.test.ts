import { describe, expect, it } from 'vitest'
import lines from '@fixtures/claude-data/usage.json'
import { emptyFileUsage, takeUsageLines, type UsageContext, type UsagePart } from '@src/shared/claude-data/usage-file'
import { usageFactsOf } from '@src/shared/claude-data/usage-line'
import { dayReader, noTokens, totalsBy, UNKNOWN } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const text = (...names: Name[]): string => names.map((name) => JSON.stringify(lines[name]) + '\n').join('')

const context = (seen = new Map<string, string>(), file = 'a'): UsageContext => ({
  seen,
  file,
  dayOf: dayReader('Europe/Berlin')
})

function read(...names: Name[]) {
  const usage = emptyFileUsage()
  takeUsageLines(usage, text(...names), context())
  return usage
}

const opus = {
  ...noTokens(),
  input: 2,
  output: 400,
  cacheWrite5m: 100,
  cacheWrite1h: 200,
  cacheRead: 1000,
  webSearch: 1,
  webFetch: 2,
  answers: 1
}

describe('Verbrauch aus einem Transkript', () => {
  it('zählt eine Antwort aus Denk- und Werkzeugblock einmal, mit allen Arten der Tokens', () => {
    const usage = read('thinking', 'toolUse')
    expect(Object.values(usage.buckets)).toEqual([
      { model: 'claude-opus-5-5', effort: 'medium', day: '2026-12-18', tokens: opus }
    ])
    expect(usage.messageIds).toEqual(['msg_eins'])
  })

  it('addiert die Denk-Tokens und `iterations` nicht zusätzlich und liest `toolUseResult` nicht', () => {
    const usage = read('thinking', 'agentResult')
    expect(totalsBy(usage.buckets, () => 'alle')['alle']).toEqual(opus)
  })

  it('teilt nach Kalendertag in der gewählten Zeitzone', () => {
    const usage = read('thinking', 'nextDay')
    expect(Object.keys(totalsBy(usage.buckets, (bucket) => bucket.day))).toEqual(['2026-12-18', '2026-12-19'])
    const utc = emptyFileUsage()
    takeUsageLines(utc, text('thinking', 'nextDay'), { seen: new Map(), file: 'a', dayOf: dayReader('UTC') })
    expect(Object.keys(totalsBy(utc.buckets, (bucket) => bucket.day))).toEqual(['2026-12-18'])
  })

  it('führt ein abweichendes angefragtes Modell mit und zählt fehlenden Effort unter „unbekannt“', () => {
    const [bucket] = Object.values(read('fallback').buckets)
    expect(bucket).toMatchObject({ model: 'claude-sonnet-5-5', requestedModel: 'claude-opus-5-5', effort: UNKNOWN })
    expect(Object.values(read('thinking').buckets)[0]).not.toHaveProperty('requestedModel')
  })

  it('führt abweichende Stufe, Tempo und Ort in einer eigenen Summe, Standardwerte nicht', () => {
    const usage = { ...lines.nextDay.message.usage, service_tier: 'priority', speed: 'fast', inference_geo: 'us' }
    const tiered = { ...lines.nextDay, message: { ...lines.nextDay.message, id: 'msg_stufe', usage } }
    const file = emptyFileUsage()
    takeUsageLines(file, text('nextDay') + JSON.stringify(tiered) + '\n', context())
    const buckets = Object.values(file.buckets)
    expect(buckets).toHaveLength(2)
    expect(buckets[0]).not.toHaveProperty('serviceTier')
    expect(buckets[1]).toMatchObject({ serviceTier: 'priority', speed: 'fast', inferenceGeo: 'us' })
    // `thinking` hat `standard`, `standard` (und keinen Ort): nichts davon steht in der Summe.
    expect(Object.keys(Object.values(read('thinking').buckets)[0]!).sort()).toEqual([
      'day',
      'effort',
      'model',
      'tokens'
    ])
  })

  it('überspringt `<synthetic>`, kaputte Zeilen, unbekannte Arten und Nachrichten ohne `usage`', () => {
    const usage = emptyFileUsage()
    const noise = ['{kaputt', '[]', '{"type":"etwas-neues","usage":{"input_tokens":5}}', JSON.stringify(lines.user)]
    takeUsageLines(usage, text('synthetic') + noise.join('\n') + '\n', context())
    expect(usage.buckets).toEqual({})
    expect(usage.messageIds).toEqual([])
  })

  it('zählt eine `message.id` aus einer anderen Datei der Umgebung nicht noch einmal', () => {
    const seen = new Map<string, string>()
    const first = emptyFileUsage()
    const second = emptyFileUsage()
    takeUsageLines(first, text('nextDay'), context(seen, 'a'))
    takeUsageLines(second, text('nextDay'), context(seen, 'b'))
    expect(first.messageIds).toEqual(['msg_zwei'])
    expect(second.buckets).toEqual({})
  })

  it('überspringt die kopierten Zeilen einer Abzweigung, auch mit ihrem Zeitstempel', () => {
    const usage = read('forkStart', 'forkCopy', 'forkOwn')
    expect(usage.messageIds).toEqual(['msg_abzweigung'])
    expect(usage.forkOf).toBe('00000000-0000-4000-8000-000000000001')
    expect(usage.firstAt).toBe('2026-12-19T08:00:00.000Z')
  })

  it('merkt Beginn, Ende, Arbeitsordner, Provider und die letzte `cost-state`', () => {
    const usage = read('user', 'thinking', 'route', 'forkCostState', 'costState', 'worktreeState')
    expect(usage).toMatchObject({
      firstAt: '2026-12-18T22:30:00.000Z',
      lastAt: '2026-12-18T22:59:00.000Z',
      cwds: ['/work/demo'],
      originalCwds: ['/work/demo'],
      route: { provider: 'anthropic', credential: 'login' },
      cost: {
        totalCostUSD: 1.5,
        byModel: { 'claude-opus-5-5': 1.2, 'claude-haiku-5-5': 0.3 },
        totalDuration: 600000,
        totalAPIDuration: 900000,
        hasUnknownModelCost: false
      }
    })
  })

  it('liest stückweise weiter wie in einem Zug', () => {
    const seen = new Map<string, string>()
    const pieces = emptyFileUsage()
    for (const name of ['thinking', 'toolUse', 'nextDay'] as const) takeUsageLines(pieces, text(name), context(seen))
    expect(pieces).toEqual(read('thinking', 'toolUse', 'nextDay'))
  })
})

describe('Teile des Lesens', () => {
  it('geben jeder Zeile nach den gemeinsamen Regeln an alle Teile, mit der ersten Zeile einer Antwort markiert', () => {
    const taken: [string | undefined, boolean][] = []
    const part: UsagePart = (_usage, line) => {
      if (line.json['type'] === 'assistant') taken.push([line.facts.answer?.messageId, line.firstOfMessage])
    }
    const seen = new Map([['msg_zwei', 'andere']])
    const usage = emptyFileUsage()
    takeUsageLines(usage, text('thinking', 'toolUse', 'nextDay', 'forkCopy', 'forkOwn'), context(seen), [part])
    // Wiederholung in derselben Datei kommt an, die Antwort einer anderen Datei und die Kopie nicht.
    expect(taken).toEqual([
      ['msg_eins', true],
      ['msg_eins', false],
      ['msg_abzweigung', true]
    ])
    expect(usage.messageIds).toEqual([])
    expect(seen.get('msg_eins')).toBe('a')
  })
})

describe('Felder einer Zeile', () => {
  it('nimmt ungültige Werte als nicht gesetzt', () => {
    const line = { ...lines.nextDay, effort: 7, message: { ...lines.nextDay.message, usage: { input_tokens: 'x' } } }
    expect(usageFactsOf(JSON.stringify(line)).answer).toMatchObject({ effort: UNKNOWN, tokens: { input: 0 } })
  })

  it('verwirft eine `cost-state` ohne Gesamtbetrag', () => {
    expect(usageFactsOf(JSON.stringify({ ...lines.costState, totalCostUSD: 'x' }))).toEqual({})
  })

  it('zählt Cache schreiben ohne Teilung nach Dauer als 5 Minuten', () => {
    const usage = { input_tokens: 1, cache_creation_input_tokens: 40 }
    const line = { ...lines.nextDay, message: { ...lines.nextDay.message, usage } }
    expect(usageFactsOf(JSON.stringify(line)).answer?.tokens).toMatchObject({ cacheWrite5m: 40, cacheWrite1h: 0 })
  })

  it('nimmt fehlenden Provider als „unbekannt“, und eine unbekannte Zeitzone als UTC', () => {
    expect(usageFactsOf('{"type":"api-request-route"}').route).toEqual({ provider: UNKNOWN, credential: UNKNOWN })
    expect(dayReader('Nirgendwo/Stadt')('2026-12-18T23:30:00.000Z')).toBe('2026-12-18')
    expect(dayReader('UTC')(undefined)).toBe(UNKNOWN)
  })
})

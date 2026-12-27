import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { breakdownsOf, overlaps } from '@src/renderer/src/costs/breakdowns'
import { costContext } from '@src/renderer/src/costs/cost-totals'
import { costsOverview } from '@src/renderer/src/costs/overview'
import { folderData } from '@tests/fakes/cost-folder'

afterEach(() => setLanguage('de'))

function breakdowns(range: 7 | 30 | 'all' = 30) {
  const { context, total } = costsOverview(costContext(folderData(), range))
  return { list: breakdownsOf(context, total), total }
}

const rowsOf = (kind: string, range: 7 | 30 | 'all' = 30) =>
  breakdowns(range)
    .list.find((one) => one.kind === kind)
    ?.rows.map(({ key, label, money, share }) => ({
      key,
      label,
      tokens: money.tokens,
      share: Number(share.toFixed(3))
    }))

describe('Aufschlüsselungen (kosten/06)', () => {
  it('zählt eine Session bei jedem ihrer Ticket-Typen einmal, mit dem Wort des Typs', () => {
    expect(rowsOf('ticketType')).toEqual([
      // task: a, b und c; bug: nur a.
      { key: 'task', label: 'Bau-Ticket', tokens: 5_100_000 + 1_000_000 + 500_000, share: 1 },
      { key: 'bug', label: 'Bug', tokens: 5_100_000, share: 0.872 }
    ])
    const { list, total } = breakdowns()
    expect(overlaps(list[0]!, total.money)).toBe(true)
  })

  it('schlüsselt nach Provider, Modell und Effort auf, Modelle ohne Datum', () => {
    expect(rowsOf('provider')).toEqual([{ key: 'anthropic', label: 'Anthropic', tokens: 6_600_000, share: 1 }])
    expect(rowsOf('model')).toEqual([
      { key: 'claude-opus-4-5', label: 'claude-opus-4-5', tokens: 6_100_000, share: 1 },
      { key: 'claude-neu-1', label: 'claude-neu-1', tokens: 500_000, share: 0 }
    ])
    expect(rowsOf('effort')).toEqual([{ key: 'high', label: 'Hoch', tokens: 6_600_000, share: 1 }])
  })

  it('nennt einen fehlenden Provider „unbekannt“ und nimmt nur Tage des Zeitraums', () => {
    const data = folderData()
    data.sessions[0]!.route = { provider: 'unknown', credential: 'unknown' }
    const { context, total } = costsOverview(costContext(data, 7))
    const provider = breakdownsOf(context, total).find((one) => one.kind === 'provider')
    expect(provider?.rows.map(({ label, money }) => [label, money.tokens])).toEqual([
      ['unbekannt', 5_100_000],
      ['Anthropic', 500_000]
    ])
  })

  it('spricht Englisch', () => {
    setLanguage('en')
    expect(rowsOf('ticketType')?.map(({ label }) => label)).toEqual(['Build ticket', 'Bug'])
    expect(rowsOf('effort')?.map(({ label }) => label)).toEqual(['High'])
  })
})

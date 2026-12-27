/** Die Risiken auf der Seite und der Bahn eines Releases (releases/08, D18); heute ist der 24.12.2026. */
import { describe, expect, it } from 'vitest'
import { releaseFile } from '@tests/unit/release-builders'
import { openReleases } from './releases.testutil'

const risky = releaseFile({
  version: '0.2.0',
  plannedReleaseDate: '2026-12-21',
  scope: [{ kind: 'feature', id: 'farm' }]
})
const other = releaseFile({ version: '0.3.0', scope: [{ kind: 'ticket', id: 'farm/01' }] })
const calm = releaseFile({
  version: '0.1.0',
  plannedReleaseDate: '2026-12-24',
  scope: [{ kind: 'feature', id: 'updates' }]
})

describe('Seite', () => {
  it('nennt jedes Risiko als Wort mit Zahl und die betroffenen Tickets', async () => {
    const { wrapper, openPage } = await openReleases([risky, other])
    await openPage()
    const risks = wrapper.findAll('.risks > li').map((one) => one.text().replace(/\s+/g, ' '))
    expect(risks).toHaveLength(3)
    expect(risks[0]).toBe('Zieldatum überfällig seit 3 Tagen')
    expect(risks[1]).toMatch(/^1 blockiert ?farm #02 ?Tiere ?Blockiert · updates #02$/)
    expect(risks[2]).toMatch(/^1 in 2 Releases ?farm #01 ?Felder ?0\.2\.0, 0\.3\.0$/)
    expect(wrapper.find('.release-risks .status-label').exists()).toBe(false)
  })

  it('zeigt ohne Risiko nichts', async () => {
    const { wrapper, openPage } = await openReleases([calm])
    await openPage()
    expect(wrapper.find('.release-risks').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Risiken')
  })

  it('ein abgesagtes Release hat keine Risiken', async () => {
    const { wrapper, openPage } = await openReleases([
      releaseFile({ status: 'cancelled', plannedReleaseDate: '2026-12-01', scope: [{ kind: 'feature', id: 'farm' }] })
    ])
    await openPage(true)
    expect(wrapper.find('.release-risks').exists()).toBe(false)
  })
})

describe('Bahn', () => {
  it('nennt das überschrittene Datum und die blockierten Tickets', async () => {
    const { textOf, wrapper } = await openReleases([risky, other])
    expect(textOf('.release-lane .date')).toMatch(/^21\. Dezember 2026 ?überfällig seit 3 Tagen$/)
    expect(textOf('.release-lane .blocked')).toBe('1 blockiert')
    expect(wrapper.get('.release-lane header').text()).not.toContain('in 2 Releases')
  })

  it('zeigt ohne Risiko nur das Datum', async () => {
    const { wrapper } = await openReleases([calm])
    expect(wrapper.find('.release-lane header .risk-word').exists()).toBe(false)
  })

  it('spricht Englisch', async () => {
    const { textOf } = await openReleases([risky], { language: 'en' })
    expect(textOf('.release-lane header')).toMatch(/overdue by 3 days.*1 blocked/)
  })
})

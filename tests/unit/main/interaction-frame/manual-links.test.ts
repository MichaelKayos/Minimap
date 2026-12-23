// Ticket 19 (Q44): Verknüpfungen von Hand stehen in den App-Daten, nie im Projekt; Lösen, Doppeltes, Obergrenze
// und ein kaputter Speicher sind geregelt.
import { describe, expect, it } from 'vitest'
import { createManualLinks } from '@src/main/interaction-frame/manual-links'
import { APP_FILES } from '@src/main/ports/app-data'
import { MAX_MANUAL_LINKS } from '@src/shared/interactions/links'
import { fakeAppData, memoryAppData } from '../../../fakes/app-data'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const ticket = { kind: 'ticket', path: '.scratch/board/issues/19-projekt.md' } as const
const feature = { kind: 'feature', feature: 'board' } as const

describe('Verknüpfungen von Hand (Ticket 19)', () => {
  it('verknüpft und löst je Interaktion, ein Ziel steht nur einmal', () => {
    const { appData, files } = memoryAppData()
    const links = createManualLinks(interactionProfileOf(appData).links)
    expect(links.set('int-1', ticket, true)).toEqual([ticket])
    expect(links.set('int-1', ticket, true)).toEqual([ticket])
    expect(links.set('int-1', feature, true)).toEqual([ticket, feature])
    expect(links.list(['int-1', 'int-2'])).toEqual({ 'int-1': [ticket, feature], 'int-2': [] })
    expect(links.set('int-1', ticket, false)).toEqual([feature])
    expect(links.set('int-1', feature, false)).toEqual([])
    expect(files.get(APP_FILES.interactionLinks)).toEqual({})
  })

  it('liest nur gültige Ziele und lässt andere Interaktionen stehen', () => {
    const { appData, files } = memoryAppData({
      [APP_FILES.interactionLinks]: { 'int-1': [ticket, { kind: 'epic' }], 'int-2': 'kaputt', other: [feature] }
    })
    const links = createManualLinks(interactionProfileOf(appData).links)
    expect(links.list(['int-1', 'int-2'])).toEqual({ 'int-1': [ticket], 'int-2': [] })
    links.set('int-2', feature, true)
    expect(files.get(APP_FILES.interactionLinks)).toMatchObject({ other: [feature], 'int-2': [feature] })
  })

  it('weist mehr als die Obergrenze ab und ändert dann nichts', () => {
    const many = Array.from({ length: MAX_MANUAL_LINKS }, (_, index) => ({ kind: 'feature', feature: `f${index}` }))
    const { appData, files } = memoryAppData({ [APP_FILES.interactionLinks]: { 'int-1': many } })
    expect(createManualLinks(interactionProfileOf(appData).links).set('int-1', ticket, true)).toEqual({
      reason: 'limit_exceeded'
    })
    expect(files.get(APP_FILES.interactionLinks)).toEqual({ 'int-1': many })
  })

  it('ein unlesbarer Speicher gilt als leer und nimmt nichts an', () => {
    const broken = fakeAppData({
      read: () => {
        throw new Error('EIO')
      },
      update: () => {
        throw new Error('EIO')
      }
    })
    const links = createManualLinks(interactionProfileOf(broken).links)
    expect(links.list(['int-1'])).toEqual({ 'int-1': [] })
    expect(links.set('int-1', ticket, true)).toEqual({ reason: 'unavailable' })
  })
})

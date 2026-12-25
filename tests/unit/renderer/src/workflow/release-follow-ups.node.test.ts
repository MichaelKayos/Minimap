/** Die Zeilen des Reiters „Meldungen“ (releases/12). */
import { expect, it } from 'vitest'
import { followUpsView } from '@src/renderer/src/workflow/release-follow-ups'
import type { ReleaseSource } from '@src/renderer/src/workflow/releases-view'
import { feature } from '../../../builders'
import { numbered } from '../../../release-builders'

const source: ReleaseSource = {
  features: [feature({ id: 'farm', title: 'Farm' })],
  tickets: [
    numbered('farm/01', { title: 'Felder', status: 'resolved' }),
    numbered('farm/02', { title: 'Tiere füttern', type: 'bug' }),
    numbered('farm/03', { title: 'Wetter', status: 'wontfix' })
  ],
  epics: [],
  doneInMain: [],
  sessionState: () => 'none'
}

it('nennt je Meldung Titel, Typ und Stand; offen sind nur auffindbare, weder erledigt noch verworfen', () => {
  const view = followUpsView({ followUps: ['farm/02', 'farm/09', 'farm/01', 'farm/03'] }, source)
  expect(view.rows).toMatchObject([
    { id: 'farm/02', reference: 'farm #02', found: { title: 'Tiere füttern', type: 'bug' } },
    { id: 'farm/09', reference: 'farm #09' },
    { id: 'farm/01', found: { state: { word: 'erledigt' } } },
    { id: 'farm/03', found: { title: 'Wetter' } }
  ])
  expect(view.rows[1]).not.toHaveProperty('found')
  expect(view.open).toBe(1)
})

it('ist ohne Meldungen leer', () => {
  expect(followUpsView({ followUps: [] }, source)).toEqual({ rows: [], open: 0 })
})

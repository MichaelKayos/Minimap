/** Die Zeilen des Reiters „Freigabe“ (releases/10). */
import { expect, it } from 'vitest'
import { criteriaView } from '@src/renderer/src/workflow/release-criteria'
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

it('nennt je Kriterium Bezug und Stand als Wort und zählt die erfüllten', () => {
  const view = criteriaView(
    [
      { title: 'Doku', done: true },
      { title: 'Probe', done: false },
      { title: 'Felder da', ticket: 'farm/01' },
      { title: 'Tiere satt', ticket: 'farm/02' },
      { title: 'Zaun', ticket: 'farm/09' }
    ],
    source
  )
  expect(view.rows).toMatchObject([
    { title: 'Doku', done: true, missing: false, state: { word: 'erfüllt', icon: 'check' } },
    { title: 'Probe', done: false, missing: false, state: { word: 'offen' } },
    { title: 'Felder da', reference: 'farm #01', missing: false, state: { word: 'erfüllt' } },
    { title: 'Tiere satt', reference: 'farm #02', missing: false },
    { title: 'Zaun', reference: 'farm #09', missing: true, state: { word: 'nicht gefunden' } }
  ])
  expect(view.rows[2]).not.toHaveProperty('done')
  expect(view.rows[0]).not.toHaveProperty('reference')
  expect(view.rows.map(({ met }) => met)).toEqual([true, false, true, false, false])
  expect(view).toMatchObject({ met: 2, open: 3 })
})

it('ist ohne Kriterien leer', () => {
  expect(criteriaView([], source)).toEqual({ rows: [], met: 0, open: 0 })
})

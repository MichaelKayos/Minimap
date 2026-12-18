import { expect, it } from 'vitest'
import { projectReview, sinceVisit } from '@src/renderer/src/frame/project-summary'
import { config, ticket } from '../../../shared/workflow/board.testutil'

it('unterscheidet fehlende Daten von einer leeren Prüfspalte und nutzt die Spalten des Projekts', () => {
  const local = { ...config, columns: config.columns.map((c) => (c.id === 'verify' ? { ...c, id: 'check' } : c)) }
  const check = ticket('01', { stage: 'check' })
  expect(projectReview(undefined, [check])).toBeUndefined()
  expect(projectReview(local, undefined)).toBeUndefined()
  expect(projectReview(config, [check])).toEqual([])
  expect(
    projectReview(local, [
      check,
      ticket('02', { stage: 'verify' }),
      ticket('03', { stage: 'check', status: 'resolved' })
    ])
  ).toEqual([check])
})

it('lässt beim ersten Besuch den Rückblick leer und zeigt danach nur Neuere, die jüngsten zuerst', () => {
  const times = [10, 11, 12]
  expect(sinceVisit(undefined, times, (t) => t)).toEqual([])
  expect(sinceVisit(10, times, (t) => t)).toEqual([12, 11])
  expect(times).toEqual([10, 11, 12])
})

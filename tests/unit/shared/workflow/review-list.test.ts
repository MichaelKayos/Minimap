import { it, expect } from 'vitest'
import { feature, snapshot, ticket } from '@tests/unit/builders'
import { defaultConfig } from '@src/shared/workflow/config'
import { reviewTickets } from '@src/shared/workflow/review-list'
const config = defaultConfig({ inbox: '', ready: '', build: '', verify: '', closed: '', clarify: '' }, '', '', '')
it('nimmt alle Prüfspalten über aktive Features, auch den Status für Menschen, älteste zuerst', () => {
  const first = ticket({ status: 'ready-for-human' })
  const second = ticket({ feature: 'beta', path: '.scratch/beta/issues/02-b.md', stage: 'verify' })
  const stand = snapshot({
    features: [feature(), feature({ id: 'beta' }), feature({ id: 'old', sunset: true })],
    tickets: [
      second,
      first,
      ticket({ feature: 'old', stage: 'verify' }),
      ...['resolved', 'archived', 'needs-triage', 'needs-info'].map((status) => ticket({ status, stage: 'verify' }))
    ],
    reviewSince: { [second.path]: 500, [first.path]: 100 }
  })
  expect(reviewTickets(stand, config)).toEqual([first, second])
  expect(reviewTickets(stand, { ...config, columns: config.columns.filter((c) => c.id !== 'verify') })).toEqual([])
})

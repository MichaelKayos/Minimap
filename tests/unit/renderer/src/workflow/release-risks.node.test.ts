/** Die Wörter der Risiken eines Releases (releases/08). */
import { expect, it } from 'vitest'
import { releaseRisks } from '@src/renderer/src/workflow/release-risks'
import type { ReleaseSource } from '@src/renderer/src/workflow/releases-view'
import { feature } from '../../../builders'
import { numbered, release } from '../../../release-builders'

it('nennt einen Blocker aus „Ohne Feature“ wie überall, einen aus demselben Feature nur mit Nummer', () => {
  const source: ReleaseSource = {
    features: [feature({ id: 'farm' }), feature({ id: 'ohne-feature', withoutFeature: true })],
    tickets: [
      numbered('farm/01', { blockedBy: ['02', 'ohne-feature/01'] }),
      numbered('farm/02'),
      numbered('ohne-feature/01')
    ],
    epics: [],
    doneInMain: [],
    sessionState: () => 'none'
  }
  const one = release({ scope: [{ kind: 'ticket', id: 'farm/01' }] })
  const [risk] = releaseRisks(one, [one], source, '2026-12-24')
  expect(risk?.tickets[0]?.detail).toBe('Blockiert · #02, ohne Feature #01')
})

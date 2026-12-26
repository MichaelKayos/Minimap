import { expect, it } from 'vitest'
import { ciOf, durationWord, stateWords } from '@src/renderer/src/phone/pulls/pull-words'
import { remote } from '@src/shared/i18n/de/remote'
import { pullRequests } from '@src/shared/i18n/de/pull-requests'

const row = { stage: 'design', draft: true, number: 3, blocked: false, blockers: [] } as const
const words = (part: Partial<Parameters<typeof stateWords>[0]>) =>
  stateWords({ ...row, blockers: [], ...part }, pullRequests, remote.pulls).map(({ text }) => text)

it('nennt Stufe, Entwurf, CI und Blocker als Wort und lässt Unbekanntes weg', () => {
  expect(words({})).toEqual([pullRequests.stages.design, pullRequests.draft])
  expect(words({ stage: null, draft: false, ci: 'pending' })).toEqual([pullRequests.open, 'CI läuft'])
  expect(words({ ci: 'failed', blocked: true, blockers: ['#9', '#10'] }).slice(2)).toEqual([
    'CI rot',
    'Blockiert durch #9, #10'
  ])
  expect(words({ blocked: true }).at(-1)).toBe('Blockiert')
})
it('nennt CI nur grün, wenn keine Prüfung offen, abgebrochen oder unbekannt ist', () => {
  const ci = (...states: ('passed' | 'failed' | 'running' | 'skipped' | 'cancelled' | 'unknown')[]) =>
    ciOf(states.map((state) => ({ name: state, state })))
  expect(ci('passed', 'skipped')).toBe('passed')
  expect(ci('passed', 'running')).toBe('pending')
  expect(ci('running', 'failed')).toBe('failed')
  expect(ci('passed', 'cancelled')).toBeUndefined()
  expect(ci('passed', 'unknown')).toBeUndefined()
  expect(ciOf(undefined)).toBeUndefined()
})
it('schreibt Dauern kurz', () => {
  expect([400, 45_000, 150_000, 120_000, 3_840_000, 3_600_000].map(durationWord)).toEqual([
    '0 s',
    '45 s',
    '2 min 30 s',
    '2 min',
    '1 h 4 min',
    '1 h'
  ])
})

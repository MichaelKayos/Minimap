import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { autopilotProposals } from '@src/shared/contract/autopilot-proposals'
import { pullRequests } from '@src/shared/contract/pull-requests'

// Grenzen der Eingaben, die Ansprüche, Fastlane und Vorschläge aus einem Fenster bekommen (workflows/90).
const accepts = (entry: { input: v.GenericSchema }, value: unknown) => v.safeParse(entry.input, value).success

describe('Eingaben der Autopiloten im Vertrag', () => {
  it.each([
    ['luis/minimap', true],
    ['luis.m_1/mini-map.app', true],
    ['', false],
    ['minimap', false],
    ['luis/minimap/issues', false],
    ['luis/mini map', false]
  ])('Repository „%s“ → %s', (repository, valid) => {
    const target = { repository, number: 7 }
    expect(accepts(pullRequests.setFastlane, { ...target, on: true })).toBe(valid)
  })

  it.each([
    ['wache', 1, true],
    ['', 1, false],
    ['wache', 0, false],
    ['wache', 1.5, false],
    ['wache', Number.MAX_SAFE_INTEGER + 1, false]
  ])('Verwerfen von „%s“ in Fassung %s → %s', (id, revision, valid) => {
    expect(accepts(autopilotProposals.discard, { id, revision })).toBe(valid)
  })

  it('lehnt überlange Namen ab', () => {
    const repository = `luis/${'m'.repeat(200)}`
    expect(accepts(pullRequests.setFastlane, { repository, number: 7, on: true })).toBe(false)
    expect(accepts(autopilotProposals.discard, { id: 'w'.repeat(10_000), revision: 1 })).toBe(false)
  })

  it('übergeht ein Feld, das es noch nicht kennt', () => {
    expect(accepts(autopilotProposals.discard, { id: 'wache', revision: 1, neu: true })).toBe(true)
  })
})

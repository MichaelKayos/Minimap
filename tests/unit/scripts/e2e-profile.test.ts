// Das Testprofil nach einem gescheiterten Fall (testarchitektur/96): wieder wie angelegt, ohne Reste.
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { keepSeededProfile, resetProfile, restoreSeededProfile } from '../../../scripts/lib/e2e-profile.mjs'

let root: string
let profile: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'minimap-e2e-profile-'))
  profile = join(root, 'profile')
  await mkdir(profile)
  await writeFile(join(profile, 'environments.json'), 'Vorlage')
})
afterEach(() => rm(root, { recursive: true, force: true }))

it('entfernt, was ein Fall liegen ließ, und stellt Geändertes her', async () => {
  await keepSeededProfile(root)
  await mkdir(join(profile, 'Sandboxes', 'rest'), { recursive: true })
  await writeFile(join(profile, 'environments.json'), 'geändert')

  await restoreSeededProfile(root)

  expect(await readdir(profile)).toEqual(['environments.json'])
  expect(await readFile(join(profile, 'environments.json'), 'utf8')).toBe('Vorlage')
})

it('lässt das Profil ohne Vorlage, wie es ist', async () => {
  await restoreSeededProfile(root)
  expect(await readdir(profile)).toEqual(['environments.json'])
})

/** Setzt ein verändertes Profil zurück; `held`: die PIDs, die es nacheinander halten, die letzte Antwort bleibt. */
async function reset(held: number[][]) {
  await keepSeededProfile(root)
  await writeFile(join(profile, 'environments.json'), 'geändert')
  const killed: number[] = []
  const reports: string[] = []
  await resetProfile(root, {
    end: async () => {},
    holders: async () => (held.length > 1 ? held.shift() : held[0]) ?? [],
    kill: async (pids) => void killed.push(...pids),
    pause: async () => {},
    report: (message) => void reports.push(message)
  })
  return { killed, reports, content: await readFile(join(profile, 'environments.json'), 'utf8') }
}

it('beendet erst den Prozess, der das Profil noch hält, und stellt es dann her', async () => {
  expect(await reset([[4711], []])).toEqual({ killed: [4711], reports: [], content: 'Vorlage' })
})

it('lässt das Profil eines Prozesses, der nicht endet, stehen und meldet es', async () => {
  const { reports, content } = await reset([[4711]])
  expect(content).toBe('geändert')
  expect(reports).toEqual([
    'Testprofil nach einem gescheiterten Fall nicht zurückgesetzt: Ein früherer Prozess hält es noch.'
  ])
})

import { jsonResearch } from '@src/main/adapters/app-data/research-profile'
import { researchPool } from '@src/shared/contract/research-pool'
import { createAppData } from '@src/main/adapters/app-data'
import { mkdtemp, realpath, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { personas } from '@src/shared/contract/personas'
import { fakePage } from '@tests/fakes/connection'
import { allRoutes } from '../../routes/all-routes'

const page = fakePage(7)
const id = 'c605ff90-37ae-4d33-b2c8-4086c984fe07'
const second = 'c605ff90-37ae-4d33-b2c8-4086c984fe08'
const profile = { id, name: 'Mira', role: 'Einkauf', goal: 'Zählen', conditions: 'Lärm' }
let environment: AbsolutePath
let folder: string

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-personas-'))))
  folder = join(environment, '.minimap', 'studio', 'personas')
})
afterEach(async () => {
  await rm(environment, { recursive: true, force: true })
})

function setup() {
  const { call } = allRoutes({
    files: environmentFiles,
    registry: { environmentOf: () => ({ name: 'Test', path: environment }) }
  })
  return {
    list: () => call(personas.list, { environment }, page),
    save: (value = profile, version?: string) =>
      call(personas.save, { environment, profile: value, version: version ?? null }, page)
  }
}

it('legt Profile exklusiv an und liest gleichnamige Personas in einem zweiten Profil', async () => {
  const { list, save } = setup()
  expect(await list()).toEqual({ items: [], problems: [] })
  const first = await save()
  expect(await save()).toEqual({ reason: 'exists' })
  const other = await save({ ...profile, id: second })
  expect(await setup().list()).toEqual({ items: [first, other], problems: [] })
  expect(JSON.parse(await readFile(join(folder, id + '.json'), 'utf8'))).toEqual({ schema: 1, ...profile })
})

it('erhält bei Umbenennung die ID und schützt fremde Änderungen', async () => {
  const { save } = setup()
  const first = await save()
  if ('reason' in first) throw new Error('Anlegen fehlgeschlagen')
  const { call } = allRoutes({
    files: environmentFiles,
    registry: { environmentOf: () => ({ name: 'Test', path: environment }) }
  })
  const release = {
    origin: id,
    assumption: 'Braucht Zeit',
    confidence: 'low' as const,
    rationale: 'Im Test beobachtet'
  }
  const publish = (version: string, name: string) =>
    call(personas.save, { environment, version, profile: { ...profile, name }, release }, page)
  const renamed = await publish(first.version, 'Jan')
  if ('reason' in renamed) throw new Error('Freigabe fehlgeschlagen')
  expect(renamed.history).toHaveLength(2)
  expect(renamed.history?.[0]).toMatchObject({ profile, confidence: 'open', rationale: '' })
  expect(await publish(first.version, 'Mira')).toEqual({ reason: 'changed' })
  expect(await save(profile, renamed.version)).toEqual({ reason: 'changed' })
  expect(renamed).toMatchObject({ profile: { id, name: 'Jan' } })
  expect(await save(profile, first.version)).toEqual({ reason: 'changed' })
  expect(await setup().list()).toEqual({ items: [renamed], problems: [] })
  const restored = await publish(renamed.version, 'Mira')
  if ('reason' in restored) throw new Error('Wiederherstellung fehlgeschlagen')
  expect(restored.history?.slice(0, 2)).toEqual(renamed.history)
  expect(restored.history?.[2]).toMatchObject({ ...release, profile })
})

it('meldet defekte, neuere und vertauschte Dateien einzeln und schreibt sie nicht um', async () => {
  const { save, list } = setup()
  const good = await save()
  for (const text of [
    '{',
    JSON.stringify({ ...profile, id: second, schema: 2 }),
    JSON.stringify({ ...profile, schema: 1 })
  ]) {
    const path = join(folder, second + '.json')
    await writeFile(path, text)
    expect(await list()).toEqual({ items: [good], problems: [second + '.json'] })
    expect(await readFile(path, 'utf8')).toBe(text)
  }
})

it('verweigert den Zugriff bei abweichendem Ordner', async () => {
  const { call } = allRoutes({ files: environmentFiles, registry: { environmentOf: () => null } })
  expect(await call(personas.list, { environment }, page)).toEqual({ reason: 'unavailable' })
})

it('behält Entwürfe im App-Profil, auch nach einem Konflikt', async () => {
  const saved = await setup().save()
  if ('reason' in saved) throw new Error('Profil fehlt')
  function local(root: string) {
    const { call } = allRoutes({
      research: jsonResearch(createAppData((name) => join(environment, root + name))),
      registry: { environmentOf: () => ({ name: 'Test', path: environment }) }
    })
    return (
      draft?: {
        profile: typeof profile
        version: string
        origin: string
        assumption: string
        confidence: 'open'
        rationale: string
      } | null
    ) => call(personas.local, { environment, id, draft }, page)
  }
  const edit = {
    version: saved.version,
    profile,
    origin: id,
    assumption: 'LOKAL',
    confidence: 'open' as const,
    rationale: 'PRIVAT'
  }
  await local('A')(edit)
  expect(await local('B')()).toEqual({ draft: null })
  const file = join(folder, id + '.json')
  const original = await readFile(file, 'utf8')
  expect(original).not.toContain('LOKAL')
  await writeFile(file, original + ' ')
  const { version, ...rest } = edit
  const { call } = allRoutes({
    files: environmentFiles,
    registry: { environmentOf: () => ({ name: 'Test', path: environment }) }
  })
  const release = {
    origin: rest.origin,
    assumption: rest.assumption,
    confidence: rest.confidence,
    rationale: rest.rationale
  }
  expect(await call(personas.save, { environment, version, profile, release }, page)).toEqual({ reason: 'changed' })
  expect(await readFile(file, 'utf8')).toBe(original + ' ')
  expect(await local('A')()).toEqual({ draft: edit })
  await local('A')(null)
  expect(await local('A')()).toEqual({ draft: null })
})

it('verknüpft B-05 erst nach Freigabe und ausschließlich im ersten App-Profil', async () => {
  const saved = await setup().save()
  if ('reason' in saved) throw new Error('Profil fehlt')
  function client(root: string) {
    return allRoutes({
      files: environmentFiles,
      research: jsonResearch(createAppData((name) => join(environment, root + name))),
      registry: { environmentOf: () => ({ name: 'Test', path: environment }) }
    }).call
  }
  const a = client('A')
  const pool = await a(
    researchPool.create,
    { environment, kind: 'observation', source: 'B-05', text: 'Privater Wortlaut', personaId: id },
    page
  )
  if ('reason' in pool || !pool.notes[0]) throw new Error('Quelle fehlt')
  const note = pool.notes[0].id
  const release = { origin: id, assumption: 'Braucht Zeit', confidence: 'low' as const, rationale: 'Test' }
  const evidence = {
    links: { [note]: 'contradicts' as const },
    assessment: 'Private Bewertung',
    experiment: 'Privater Versuch'
  }
  const send = (version: string) => a(personas.save, { environment, version, profile, release, evidence }, page)
  const result = await send(saved.version)
  if ('reason' in result || !result.history?.[1]) throw new Error('Stand fehlt')
  const revision = result.history[1].id
  expect(await send(saved.version)).toEqual({ reason: 'changed' })
  const load = (root: string) => client(root)(personas.evidence, { environment, id }, page)
  expect(await load('A')).toEqual({ versions: { [revision]: evidence } })
  expect(await load('B')).toEqual({ versions: {} })
  const text = await readFile(join(folder, id + '.json'), 'utf8')
  for (const marker of [note, 'B-05', 'Privat', 'contradicts']) expect(text).not.toContain(marker)
  expect(await a(researchPool.list, { environment }, page)).toEqual(pool)
})

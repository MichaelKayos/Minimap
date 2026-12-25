import { jsonResearch } from '@src/main/adapters/app-data/research-profile'
import { writeFileSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { researchPool, type ResearchDraft } from '@src/shared/contract/research-pool'
import { fakePage } from '@tests/fakes/connection'
import { allRoutes } from '../../routes/all-routes'

const page = fakePage(7)
const draft: ResearchDraft = { kind: 'interview', source: 'Fall 22', text: '  Testmarker-Kiesel-29\nZeile zwei  ' }
let home: string
let environment: AbsolutePath
let file: string

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'minimap-research-'))
  environment = absolutePath(join(home, 'projekt'))
  file = join(home, 'profil', APP_FILES.researchPool)
  await mkdir(environment)
  await mkdir(join(home, 'profil'))
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

function setup(startTurn = vi.fn(), profile = 'profil') {
  const appData = createAppData((name) => join(home, profile, name))
  const roots = new Map<string, typeof environment>([[page.id, environment]])
  const registry = {
    environmentOf({ id }: { id: string }) {
      const path = roots.get(id)
      return path ? { name: 'Test', path } : null
    }
  }
  const route = allRoutes({
    registry,
    research: jsonResearch(appData),
    files: environmentFiles,
    assistantProvider: { turns: { startTurn } }
  })
  return { ...route, appData, roots }
}

it('bewahrt wortgleiche Eingaben mit eigenen Kennungen nur im Profil, auch nach Neustart', async () => {
  const startTurn = vi.fn()
  const first = setup(startTurn)
  expect(await first.call(researchPool.list, { environment }, page)).toEqual({ notes: [] })
  const one = await first.call(researchPool.create, { environment, ...draft }, page)
  const two = await first.call(researchPool.create, { environment, ...draft }, page)
  if ('reason' in one || 'reason' in two) throw new Error('Anlegen fehlgeschlagen')
  expect(two.notes).toEqual([expect.objectContaining(draft), ...one.notes])
  expect(two.notes[0]?.id).not.toBe(one.notes[0]?.id)
  const next = setup(startTurn)
  expect(await next.call(researchPool.list, { environment }, page)).toEqual(two)
  expect(await readFile(file, 'utf8')).toContain('Testmarker-Kiesel-29')
  expect(await readdir(environment)).toEqual([])
  expect(startTurn).not.toHaveBeenCalled()
  expect(first.log).not.toHaveBeenCalled()
  expect(next.log).not.toHaveBeenCalled()
})

it('beachtet den Fensterordner auch bei verspäteten Anfragen und erhält andere Sammlungen', async () => {
  const { roots, call } = setup()
  const other = fakePage(9)
  const path = absolutePath(join(home, 'zweites'))
  const first = await call(researchPool.create, { environment, ...draft }, page)
  expect(await call(researchPool.list, { environment }, other)).toEqual({ reason: 'unavailable' })
  roots.set(other.id, path)
  expect(await call(researchPool.list, { environment }, other)).toEqual({ reason: 'unavailable' })
  expect(await call(researchPool.create, { environment, ...draft }, other)).toEqual({ reason: 'unavailable' })
  expect(await call(researchPool.list, { environment: path }, other)).toEqual({ notes: [] })
  const second = await call(researchPool.create, { environment: path, ...draft, kind: 'observation' }, other)
  expect(second).toMatchObject({ notes: [{ kind: 'observation' }] })
  expect(await call(researchPool.list, { environment }, page)).toEqual(first)
})

it.each([{ source: ' \t' }, { text: '\n' }])('verwirft leere Pflichtfelder %o vor dem Schreiben', async (empty) => {
  const { call, appData, log } = setup()
  const write = vi.spyOn(appData, 'update')
  await expect(call(researchPool.create, { environment, ...draft, ...empty }, page)).rejects.toThrow()
  expect(write).not.toHaveBeenCalled()
  expect(String(log.mock.calls)).not.toContain('Testmarker-Kiesel-29')
})

it.each([
  ['{', 'corrupt'],
  ['[]', 'corrupt'],
  ['{}', 'corrupt'],
  ['{"version":2}', 'newer'],
  ['{"environments":[{"path":"/anderer","notes":[{}]}]}', 'corrupt']
])('erhält unlesbare oder neuere Daten unverändert (%s)', async (content, reason) => {
  const { call, appData } = setup()
  const write = vi.spyOn(appData, 'update')
  await writeFile(file, content)
  expect(await call(researchPool.list, { environment }, page)).toEqual({ reason })
  expect(await call(researchPool.create, { environment, ...draft }, page)).toEqual({ reason })
  expect(write).not.toHaveBeenCalled()
  expect(await readFile(file, 'utf8')).toBe(content)
})

it('meldet Lese- und Schreibfehler ohne Rohtext', async () => {
  const { call, appData, log } = setup()
  vi.spyOn(appData, 'read').mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(await call(researchPool.list, { environment }, page)).toEqual({ reason: 'failed' })
  vi.spyOn(appData, 'update').mockReturnValue({ ok: false, reason: 'io' })
  expect(await call(researchPool.create, { environment, ...draft }, page)).toEqual({ reason: 'failed' })
  expect(log).not.toHaveBeenCalled()
})

it('erkennt einen Austausch nach der Prüfung und einen ausgelassenen Schreibvorgang', async () => {
  const { call, appData } = setup()
  const changed = { environments: [{ path: environment, notes: [] }] }
  let replacement: unknown = changed
  const update = vi
    .spyOn(appData, 'update')
    .mockImplementationOnce((_file, change) => {
      replacement = change(changed)
      return { ok: false, reason: 'unchanged' }
    })
    .mockReturnValueOnce({ ok: false, reason: 'unsupported-version' })
  const input = { environment, ...draft }
  expect(await call(researchPool.create, input, page)).toEqual({ reason: 'failed' })
  expect(await call(researchPool.create, input, page)).toEqual({ reason: 'failed' })
  expect(replacement).toBeUndefined()
  expect(update).toHaveBeenCalledTimes(2)
})

it.each(['{', '[]'])('lässt nach der Prüfung eingetroffene beschädigte Daten am Ort (%s)', async (content) => {
  const { call, appData } = setup()
  const read = appData.read
  vi.spyOn(appData, 'read').mockImplementationOnce((name) => {
    const initial = read(name)
    writeFileSync(file, content)
    return initial
  })
  expect(await call(researchPool.create, { environment, ...draft }, page)).toEqual({ reason: 'failed' })
  expect(await readFile(file, 'utf8')).toBe(content)
  expect(await readdir(join(home, 'profil'))).toEqual([APP_FILES.researchPool])
})

it('verknüpft B-02 ohne Kopien je Profil und löst jede Zuordnung getrennt', async () => {
  const mira = '00000000-0000-4000-8000-000000000001',
    jan = '00000000-0000-4000-8000-000000000002'
  const { call, appData } = setup()
  const folder = join(environment, '.minimap', 'studio', 'personas')
  await mkdir(folder, { recursive: true })
  const file = join(folder, mira + '.json')
  const content = JSON.stringify({
    schema: 1,
    id: mira,
    name: 'Mira',
    role: 'Lager',
    goal: 'Zählen',
    conditions: 'Lärm'
  })
  await writeFile(file, content)
  const result = await call(researchPool.create, { environment, ...draft, source: 'B-02', personaId: mira }, page)
  if ('reason' in result || !result.notes[0]) throw new Error('B-02 fehlt')
  const note = result.notes[0]
  expect(note.personaIds).toEqual([mira])
  const link = (personaId: string, linked: boolean) =>
    call(researchPool.link, { environment, noteId: note.id, personaId, linked }, page)
  const both = { notes: [{ ...note, personaIds: [mira, jan] }] }
  expect(await link(jan, true)).toEqual(both)
  expect(await link(jan, true)).toEqual(both)
  expect(await setup().call(researchPool.list, { environment }, page)).toEqual(both)
  await mkdir(join(home, 'anderes'))
  expect(await setup(vi.fn(), 'anderes').call(researchPool.list, { environment }, page)).toEqual({ notes: [] })
  vi.spyOn(appData, 'update').mockReturnValueOnce({ ok: false, reason: 'unsupported-version' })
  expect(await link(mira, false)).toEqual({ reason: 'failed' })
  expect(await call(researchPool.list, { environment }, page)).toEqual(both)
  expect(await link(mira, false)).toEqual({ notes: [{ ...note, personaIds: [jan] }] })
  expect(await link(jan, false)).toEqual({ notes: [{ ...note, personaIds: [] }] })
  expect(await readFile(file, 'utf8')).toBe(content)
})

it('hält Erkenntnisse mit lokalen Quellen über einen Neustart getrennt vom Projekt', async () => {
  const { call } = setup()
  const result = await call(researchPool.create, { environment, ...draft }, page)
  if ('reason' in result || !result.notes[0]) throw new Error('Notiz fehlt')
  const noteIds = [result.notes[0].id]
  const input = { environment, noteIds, text: 'Bestätigung fehlt' }
  const saved = await call(researchPool.insight, input, page)
  expect(saved).toMatchObject({ notes: result.notes, insights: [{ noteIds, text: input.text }] })
  await expect(call(researchPool.insight, { ...input, text: ' ' }, page)).rejects.toThrow()
  await expect(call(researchPool.insight, { ...input, noteIds: [...noteIds, ...noteIds] }, page)).rejects.toThrow()
  expect(await call(researchPool.insight, { ...input, noteIds: [crypto.randomUUID()] }, page)).toEqual({
    reason: 'failed'
  })
  expect(await setup().call(researchPool.list, { environment }, page)).toEqual(saved)
  expect(await readdir(environment)).toEqual([])
})

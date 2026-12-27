/**
 * Das Gerüst aus einer Vorlage, die nicht passt (erweiterungen/17): Sind `extension.json` oder `package.json` der
 * Vorlage kein JSON-Objekt, sagt `scaffold` `no-template` mit der Datei und schreibt nichts in den Ordner.
 */
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import faehigkeitUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-unbekannt.json'
import faehigkeitNurKern from '@fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-nur-kern.json'
import hauptFaehigkeitOhneMain from '@fixtures/erweiterungen/manifeste/ungueltig/haupt-faehigkeit-ohne-main.json'
import { scaffold, validate } from '@src/main/adapters/extension-tools/offline'

let root: string
let template: string
let folder: string

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-offline-')))
  template = join(root, 'paket', 'template')
  folder = join(root, 'projekt', '.minimap', 'extensions', 'kosten')
  await mkdir(join(root, 'paket', 'types'), { recursive: true })
  await mkdir(template, { recursive: true })
  await mkdir(folder, { recursive: true })
  await writeFile(join(root, 'paket', 'package.json'), JSON.stringify({ name: '@minimap/extension-api', version: '1' }))
  await writeFile(join(root, 'paket', 'index.d.ts'), 'export {}\n')
  await writeFile(join(root, 'paket', 'index.js'), 'export {}\n')
  await writeFile(join(root, 'paket', 'types', 'api.d.ts'), 'export {}\n')
  await writeFile(join(template, 'package.json'), JSON.stringify({ name: 'vorlage' }))
})

afterEach(() => rm(root, { recursive: true, force: true }))

describe('Gerüst aus einer kaputten Vorlage (erweiterungen/17)', () => {
  it.each([
    ['extension.json', '[1, 2]'],
    ['extension.json', '{ kein json'],
    ['package.json', '"nur ein Wort"']
  ])('%s mit %s: no-template, und der Ordner bleibt leer', async (file, text) => {
    await writeFile(join(template, 'extension.json'), JSON.stringify({ id: 'vorlage', name: 'Vorlage' }))
    await writeFile(join(template, file), text)

    expect(await scaffold(folder, template)).toEqual({ reason: 'no-template', detail: { file } })
    expect(await readdir(folder)).toEqual([])
  })

  it('mit passender Vorlage: Kennung und Name im Manifest', async () => {
    await writeFile(join(template, 'extension.json'), JSON.stringify({ id: 'vorlage', name: 'Vorlage' }))
    expect(await scaffold(folder, template, 'Kosten')).toMatchObject({ ok: true, result: { id: 'kosten' } })
  })
})

describe('validate_manifest mit Fähigkeiten (erweiterungen/26)', () => {
  it('meldet eine unbekannte Fähigkeit mit demselben Pfad wie das Manifest: capabilities', async () => {
    const unknown = join(root, 'projekt', '.minimap', 'extensions', 'fremd')
    await mkdir(unknown, { recursive: true })
    await writeFile(join(unknown, 'extension.json'), JSON.stringify(faehigkeitUnbekannt))
    expect(await validate(unknown)).toMatchObject({ reason: 'invalid-manifest', detail: { issues: ['capabilities'] } })
  })
  it.each([
    ['faehigkeit-nur-kern', faehigkeitNurKern],
    ['haupt-faehigkeit-ohne-main', hauptFaehigkeitOhneMain]
  ])('%s: Pfad capabilities wie das Manifest (erweiterungen/35)', async (name, manifest) => {
    const bad = join(root, 'projekt', '.minimap', 'extensions', name)
    await mkdir(bad, { recursive: true })
    await writeFile(join(bad, 'extension.json'), JSON.stringify(manifest))
    expect(await validate(bad)).toMatchObject({ reason: 'invalid-manifest', detail: { issues: ['capabilities'] } })
  })
})

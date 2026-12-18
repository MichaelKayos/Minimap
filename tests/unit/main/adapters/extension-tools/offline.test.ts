/**
 * Das Gerüst aus einer Vorlage, die nicht passt (erweiterungen/17): Sind `extension.json` oder `package.json` der
 * Vorlage kein JSON-Objekt, sagt `scaffold` `no-template` mit der Datei und schreibt nichts in den Ordner.
 */
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { scaffold } from '@src/main/adapters/extension-tools/offline'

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

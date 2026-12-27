import { mkdir, mkdtemp, realpath, rename, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREVIEW_IMAGE_BYTES } from '@src/shared/explorer'
import { tryFileSymlink } from '@tests/file-symlink'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { createImageResources } from '@src/main/page/image-resources'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'

let temp: string
let root: AbsolutePath
let environment: AbsolutePath
const scopes = createConnectionScopes(vi.fn())
const page = createFakeWebContents()
const registry = { environmentOf: () => ({ path: environment, name: 'Ordner' }) }
const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])
let worktrees: string[]
const images = createImageResources({ files, scopeOf: scopes.scopeOf, registry, rootsOf: () => worktrees })
const issue = (name: string) => images.forPage(asContents(page)).issue({ root, entry: entryPath(name) })!

beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-bilder-')))
  root = absolutePath(join(temp, 'innen'))
  environment = root
  worktrees = []
  await mkdir(root)
})

afterEach(async () => {
  scopes.dispose()
  await rm(temp, { recursive: true, force: true })
})

describe('minimap-image', () => {
  it('liefert SVG abgeschottet unter einer zufälligen Adresse ohne Pfad', async () => {
    const svg = '<?xml version="1.0"?>\n<!-- Logo --><svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'
    await writeFile(join(root, 'privat.svg'), svg)
    const url = issue('privat.svg')
    expect(url).toMatch(/^minimap-image:\/\/[0-9a-f]{64}\/$/)
    expect(issue('privat.svg')).not.toBe(url)
    const response = await images.respond(url)
    expect(response.status).toBe(200)
    expect(response.headers).toMatchObject({
      'Content-Type': 'image/svg+xml',
      'Content-Security-Policy':
        "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    })
    expect(new TextDecoder().decode(response.body)).toBe(svg)
  })

  it('liefert SVG mit interner DTD unverändert und abgeschottet aus', async () => {
    const svg = [
      '<?xml version="1.0"?>',
      '<!DOCTYPE svg [',
      '<!-- Das Ende ]> im Kommentar gehört nicht zur Deklaration. -->',
      '<?hinweis ]> ?>',
      '<!ENTITY title "A ]> B">',
      "<!ENTITY andere 'Text'>",
      ']>',
      '<svg xmlns="http://www.w3.org/2000/svg"><title>&title;</title></svg>'
    ].join('\n')
    await writeFile(join(root, 'logo.svg'), svg)
    const response = await images.respond(issue('logo.svg'))
    expect(response.status).toBe(200)
    expect(response.headers?.['Content-Type']).toBe('image/svg+xml')
    expect(response.headers?.['Content-Security-Policy']).toMatch(/^sandbox;/)
    expect(new TextDecoder().decode(response.body)).toBe(svg)
  })

  it('verwirft ein SVG in einer offenen DTD, im HTML oder jenseits der Vorschaugrenze für den Vorspann', async () => {
    for (const text of [
      '<!DOCTYPE svg [<!ENTITY title "Titel"><svg/>',
      '<!DOCTYPE svg [<!ENTITY title "Titel">]><html><svg/></html>',
      '<!DOCTYPE svg [<!--' + 'x'.repeat(64 * 1024) + '-->]><svg/>'
    ]) {
      await writeFile(join(root, 'falsch.svg'), text)
      expect(await images.respond(issue('falsch.svg'))).toEqual({ status: 404 })
    }
  })

  it('erkennt den Bildtyp und prüft Endung, Inhalt und Größe beim Abruf neu', async () => {
    const path = join(root, 'bild.jpg')
    await writeFile(path, png)
    const url = issue('bild.jpg')
    expect(await images.respond(url)).toMatchObject({
      status: 200,
      body: png,
      headers: { 'Content-Type': 'image/png' }
    })
    for (const extra of ['../bild.jpg', '?v=1', '%2f', '#x']) {
      expect(await images.respond(url + extra)).toEqual({ status: 404 })
    }
    await truncate(path, PREVIEW_IMAGE_BYTES + 1)
    expect(await images.respond(url)).toEqual({ status: 404 })
    await writeFile(path, '<svg/>')
    expect(await images.respond(url)).toEqual({ status: 404 })
    await writeFile(join(root, 'bild.txt'), png)
    expect(await images.respond(issue('bild.txt'))).toEqual({ status: 404 })
    await writeFile(join(root, 'bild.svg'), '<html><svg/></html>')
    expect(await images.respond(issue('bild.svg'))).toEqual({ status: 404 })
  })

  it('folgt weder einem Weg hinaus noch einem inzwischen ausgetauschten Ordner', async () => {
    await writeFile(join(temp, 'bild.png'), png)
    expect(await images.respond(issue('../bild.png'))).toEqual({ status: 404 })
    const folder = join(root, 'bilder')
    await mkdir(folder)
    await writeFile(join(folder, 'bild.png'), png)
    const url = issue('bilder/bild.png')
    await rm(folder, { recursive: true })
    await symlink(temp, folder, process.platform === 'win32' ? 'junction' : 'dir')
    expect(await images.respond(url)).toEqual({ status: 404 })
  })

  it('liefert nichts über einen inzwischen ausgetauschten Datei-Verweis', async ({ skip }) => {
    const url = issue('bild.png')
    await writeFile(join(temp, 'bild.png'), png)
    if (!(await tryFileSymlink(join(temp, 'bild.png'), join(root, 'bild.png')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await images.respond(url)).toEqual({ status: 404 })
  })

  it('widerruft je Fenster, auch während eines Abrufs, beim Neuladen und beim Umgebungswechsel', async () => {
    await writeFile(join(root, 'bild.svg'), '<svg/>')
    const url = issue('bild.svg')
    images.forPage(asContents(createFakeWebContents())).revoke(url)
    expect((await images.respond(url)).status).toBe(200)
    const pending = images.respond(url)
    images.forPage(asContents(page)).revoke(url)
    expect(await pending).toEqual({ status: 404 })
    const second = issue('bild.svg')
    scopes.endScopeOf(asContents(page), 'reload')
    expect(await images.respond(second)).toEqual({ status: 404 })
    const third = issue('bild.svg')
    environment = absolutePath(temp)
    expect(await images.respond(third)).toEqual({ status: 404 })
    environment = root
    expect(await images.respond(third)).toEqual({ status: 404 })
  })

  it('widerruft Bilder eines entfernten Worktrees auch ohne Abruf bis zur Wiederaufnahme', async () => {
    const old = absolutePath(join(temp, 'alt'))
    const other = absolutePath(join(temp, 'weiter'))
    for (const folder of [old, other]) {
      await mkdir(folder)
      await writeFile(join(folder, 'bild.png'), png)
    }
    const show = (folder: AbsolutePath) =>
      images.forPage(asContents(page)).issue({ root: folder, entry: entryPath('bild.png') })!
    worktrees = [old, other]
    const first = show(old)
    const second = show(other)
    worktrees = [other]
    images.rootsChanged()
    worktrees = [old, other]
    images.rootsChanged()
    expect(await images.respond(first)).toEqual({ status: 404 })
    expect((await images.respond(second)).status).toBe(200)
    expect((await images.respond(show(old))).status).toBe(200)
  })

  it('erkennt einen zwischen zwei Meldungen ersetzten Worktree auch am selben Pfad', async () => {
    const copy = absolutePath(join(temp, 'kopie'))
    const path = join(copy, 'bild.png')
    await mkdir(copy)
    await writeFile(path, png)
    worktrees = [copy]
    const show = () => images.forPage(asContents(page)).issue({ root: copy, entry: entryPath('bild.png') })!
    const url = show()
    expect((await images.respond(url)).status).toBe(200)
    await rename(copy, join(temp, 'vorher'))
    await mkdir(copy)
    await writeFile(path, png)
    expect(await images.respond(url)).toEqual({ status: 404 })
    expect((await images.respond(show())).status).toBe(200)
  })

  it('bindet eine Vorschau im Worktree an genau diesen aktiven Ordner', async () => {
    const copy = absolutePath(join(temp, 'kopie'))
    await mkdir(copy)
    await writeFile(join(copy, 'bild.svg'), '<svg/>')
    const target = { root: copy, entry: entryPath('bild.svg') }
    const owner = images.forPage(asContents(page))
    expect(owner.issue(target)).toBeUndefined()
    worktrees.push(copy)
    const url = owner.issue(target)!
    expect((await images.respond(url)).status).toBe(200)
    worktrees = [temp]
    expect(await images.respond(url)).toEqual({ status: 404 })
    worktrees = [copy]
    expect(await images.respond(url)).toEqual({ status: 404 })
  })
})

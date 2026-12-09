import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isFolder, resolveFolder } from '../../../src/main/folders'

// Unter Windows brauchen Ordner-Verweise Junctions; die Fälle mit Verweisen laufen dort als Junction.
const linkType = process.platform === 'win32' ? 'junction' : 'dir'

let root: string
let environment: string

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folders-')))
  environment = join(root, 'env')
  await mkdir(join(environment, 'src', 'deep'), { recursive: true })
  await mkdir(join(root, 'env-other'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('isFolder', () => {
  it('erkennt einen Ordner, auch außerhalb einer Umgebung, und sonst nichts', async () => {
    await writeFile(join(environment, 'file.txt'), '')
    expect(await isFolder(join(root, 'env-other'))).toBe(true)
    expect(await isFolder(join(environment, 'file.txt'))).toBe(false)
    expect(await isFolder(join(root, 'fehlt'))).toBe(false)
  })
})

describe('resolveFolder', () => {
  it('liefert einen echten Unterordner', async () => {
    expect(await resolveFolder(environment, join('src', 'deep'))).toBe(join(environment, 'src', 'deep'))
  })

  it('lehnt .., eine Datei und Fehlendes ab', async () => {
    await writeFile(join(environment, 'file.txt'), '')
    expect(await resolveFolder(environment, join('..', 'env-other'))).toBeUndefined()
    expect(await resolveFolder(environment, 'file.txt')).toBeUndefined()
    expect(await resolveFolder(environment, 'missing')).toBeUndefined()
  })

  it('folgt einem Verweis nach innen, aber nicht nach außen', async () => {
    await symlink(join(environment, 'src', 'deep'), join(environment, 'inner'), linkType)
    await symlink(join(root, 'env-other'), join(environment, 'outer'), linkType)
    expect(await resolveFolder(environment, 'inner')).toBe(join(environment, 'src', 'deep'))
    expect(await resolveFolder(environment, 'outer')).toBeUndefined()
  })

  // Unter Linux sind NFC und NFD zwei Ordner. macOS legt den zweiten gar nicht erst an.
  it.runIf(process.platform === 'linux')(
    'lehnt einen Verweis auf den Nachbarn mit anderer Normalisierung ab (Linux)',
    async () => {
      const nfc = join(root, 'café')
      const nfd = join(root, 'café')
      await mkdir(nfc)
      await mkdir(nfd)
      await symlink(nfd, join(nfc, 'sibling'), 'dir')
      await symlink(nfc, join(nfd, 'sibling'), 'dir')

      expect(await resolveFolder(nfc, 'sibling')).toBeUndefined()
      expect(await resolveFolder(nfd, 'sibling')).toBeUndefined()
    }
  )
})

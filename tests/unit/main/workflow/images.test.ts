import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, open, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { MAX_TICKET_IMAGE_BYTES } from '@src/shared/workflow/model'
import { readTicketImage, ticketImageToOpen } from '@src/main/workflow/images'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]
const ticket = '.scratch/a/issues/01-bug.md'

let temp: string
let environment: AbsolutePath
let outside: string
beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-images-')))
  environment = absolutePath(join(temp, 'projekt'))
  outside = join(temp, 'draussen')
  await mkdir(outside)
  await writeFile(join(outside, 'geheim.png'), Uint8Array.from(PNG))
  await mkdir(join(environment, '.scratch/a/issues/assets'), { recursive: true })
  const assets = join(environment, '.scratch/a/issues/assets')
  await writeFile(join(assets, 'ok.png'), Uint8Array.from(PNG))
  await writeFile(join(assets, 'png-als.jpg'), Uint8Array.from(PNG))
  await writeFile(join(assets, 'svg.png'), '<svg/>')
  await mkdir(join(assets, 'ordner.png'))
  // Eine Datei knapp über der Grenze, ohne 10 MB zu schreiben.
  const big = await open(join(assets, 'gross.png'), 'w')
  await big.truncate(MAX_TICKET_IMAGE_BYTES + 1)
  await big.close()
})
afterAll(() => rm(temp, { recursive: true, force: true }))

describe('Bilder am Ticket lesen (workflow-board/42)', () => {
  it('prüft ein Bild relativ zum Ticket und nennt seinen Typ und den Eintrag', async () => {
    const result = await readTicketImage(environmentFiles, environment, ticket, 'assets/ok.png')
    expect(result).toMatchObject({ kind: 'image', mimeType: 'image/png' })
    expect(result).toHaveProperty('entry', '.scratch/a/issues/assets/ok.png')
  })

  it('lässt den Inhalt entscheiden: ein PNG namens .jpg zeigt sich als PNG', async () => {
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/png-als.jpg')).toMatchObject({
      kind: 'image',
      mimeType: 'image/png'
    })
  })

  it('weist Inhalt ab, der kein erlaubtes Bild ist, auch mit Bild-Endung', async () => {
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/svg.png')).toEqual({ kind: 'refused' })
  })

  it('meldet fehlende Dateien, zu große Bilder und Ordner', async () => {
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/fehlt.png')).toEqual({
      kind: 'missing'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/gross.png')).toEqual({
      kind: 'tooLarge'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/ordner.png')).toEqual({
      kind: 'refused'
    })
  })

  it('weist Ziele außerhalb, Netz-Adressen, falsche Endungen und fremde Tickets ab', async () => {
    expect(await readTicketImage(environmentFiles, environment, ticket, '../../../../draussen.png')).toEqual({
      kind: 'refused'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket, 'https://example.com/a.png')).toEqual({
      kind: 'refused'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/notiz.txt')).toEqual({
      kind: 'refused'
    })
    expect(await readTicketImage(environmentFiles, environment, 'README.md', 'assets/ok.png')).toEqual({
      kind: 'refused'
    })
    expect(await readTicketImage(environmentFiles, environment, '../x/issues/01-a.md', 'assets/ok.png')).toEqual({
      kind: 'refused'
    })
  })

  it('liest kein Bild über einen Verweis nach außen (architecture/37)', async ({ skip }) => {
    const assets = join(environment, '.scratch/a/issues/assets')
    await symlink(outside, join(assets, 'raus'), process.platform === 'win32' ? 'junction' : 'dir')
    // Durch den Ordner-Verweis liegt der Pfad draußen: Für die Umgebung gibt es ihn nicht.
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/raus/geheim.png')).toEqual({
      kind: 'missing'
    })
    if (!(await tryFileSymlink(join(outside, 'geheim.png'), join(assets, 'raus.png')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await readTicketImage(environmentFiles, environment, ticket, 'assets/raus.png')).toEqual({ kind: 'refused' })
  })
})

describe('Bild einer Worktree-Fassung öffnen (worktree-management/12)', () => {
  it('nennt den Pfad eines Bildes, das im Ordner liegt', async () => {
    expect(await ticketImageToOpen(environmentFiles, environment, ticket, 'assets/ok.png')).toBe(
      join(environment, '.scratch', 'a', 'issues', 'assets', 'ok.png')
    )
  })

  it('nennt keinen Pfad für Fehlendes, Ordner, Nicht-Bilder und Ziele außerhalb', async () => {
    for (const src of [
      'assets/fehlt.png',
      'assets/ordner.png',
      'assets/svg.png',
      'assets/notiz.txt',
      '../../../../draussen/geheim.png',
      'https://example.com/a.png'
    ]) {
      expect(await ticketImageToOpen(environmentFiles, environment, ticket, src)).toBeUndefined()
    }
    expect(
      await ticketImageToOpen(environmentFiles, environment, '../x/issues/01-a.md', 'assets/ok.png')
    ).toBeUndefined()
  })

  it('öffnet kein Bild über einen Verweis nach außen', async ({ skip }) => {
    const assets = join(environment, '.scratch/a/issues/assets')
    await symlink(outside, join(assets, 'raus2'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await ticketImageToOpen(environmentFiles, environment, ticket, 'assets/raus2/geheim.png')).toBeUndefined()
    if (!(await tryFileSymlink(join(outside, 'geheim.png'), join(assets, 'raus2.png')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await ticketImageToOpen(environmentFiles, environment, ticket, 'assets/raus2.png')).toBeUndefined()
  })
})

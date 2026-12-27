// Dateikopien für einen Interaktionsgast (Ticket 10, Q17): nur eine normale Datei ohne Verweis auf dem Weg und
// mit einem harten Link, gebunden an Pfad und Identität; ein Zielwechsel kopiert nichts.
import {
  link,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { interactionFileCopies } from '@src/main/adapters/node-files/interaction-file-copies'

let base = ''
let workdir = ''
let appData = ''

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-kopien-')))
  workdir = join(base, 'projekt')
  appData = join(base, 'app-daten')
  await mkdir(join(workdir, 'docs'), { recursive: true })
  await writeFile(join(workdir, 'docs', 'plan.md'), '# Plan')
  await writeFile(join(base, 'geheim.md'), 'geheim')
})
afterEach(() => rm(base, { recursive: true, force: true }))

const copies = () => interactionFileCopies(appData)

async function located(path: string): Promise<string> {
  const target = await copies().locate(workdir, path)
  if (typeof target !== 'string') throw new Error(target.reason)
  return target
}

const copy = (target: string, path = 'docs/plan.md') =>
  copies().copy({ instance: 'g1', fileId: 'plan', workdir, path, target })

describe('Dateikopien', () => {
  it('kopiert die geprüfte Datei nur für diese Instanz und entfernt sie wieder', async () => {
    const copied = await copy(await located('docs/plan.md'))
    if ('reason' in copied) throw new Error(copied.reason)
    const read = await copies().read(copied.root, 'plan', 1024)
    expect('reason' in read ? read : new TextDecoder().decode(read)).toBe('# Plan')
    expect(await copies().read(copied.root, 'anders', 1024)).toEqual({ reason: 'missing' })
    await copies().drop('g1')
    expect(await readdir(join(appData, '.copies'))).toEqual([])
  })

  it('kopiert ein Ticket unter .scratch und lässt die Datei im Projekt unverändert (Ticket 19)', async () => {
    const ticketPath = '.scratch/bereich/issues/19-projekt.md'
    const original = join(workdir, ...ticketPath.split('/'))
    await mkdir(join(workdir, '.scratch', 'bereich', 'issues'), { recursive: true })
    await writeFile(original, '# 19: Projekt')
    const before = await stat(original)
    const target = await copies().locate(workdir, ticketPath)
    if (typeof target !== 'string') throw new Error(target.reason)
    const copied = await copies().copy({ instance: 'g1', fileId: 'ticket', workdir, path: ticketPath, target })
    if ('reason' in copied) throw new Error(copied.reason)
    const read = await copies().read(copied.root, 'ticket', 1024)
    expect('reason' in read ? read : new TextDecoder().decode(read)).toBe('# 19: Projekt')
    const after = await stat(original)
    expect(await readFile(original, 'utf8')).toBe('# 19: Projekt')
    expect([after.mtimeMs, after.size, after.ino, after.nlink]).toEqual([before.mtimeMs, before.size, before.ino, 1])
    expect(copied.root.startsWith(appData)).toBe(true)
  })

  it('Zielwechsel: eine ersetzte Datei passt nicht mehr zur Freigabe, nichts wird kopiert', async () => {
    const target = await located('docs/plan.md')
    await writeFile(join(workdir, 'docs', 'neu.md'), '# Anderer Inhalt')
    await rename(join(workdir, 'docs', 'neu.md'), join(workdir, 'docs', 'plan.md'))
    expect(await copy(target)).toEqual({ reason: 'outside' })
    expect(await located('docs/plan.md')).not.toBe(target)
  })

  it('neuer Inhalt in derselben Datei (gleicher Inode) passt nicht mehr zur Freigabe', async () => {
    const target = await located('docs/plan.md')
    await writeFile(join(workdir, 'docs', 'plan.md'), '# Umgeschrieben')
    expect(await copy(target)).toEqual({ reason: 'outside' })
  })

  it('fremde Pfade: Verweis auf dem Weg und harter Link zählen als außerhalb, eine fehlende Datei als fehlend', async () => {
    await symlink(base, join(workdir, 'ausbruch'), 'junction')
    expect(await copies().locate(workdir, 'ausbruch/geheim.md')).toEqual({ reason: 'outside' })
    await link(join(base, 'geheim.md'), join(workdir, 'docs', 'hart.md'))
    expect(await copies().locate(workdir, 'docs/hart.md')).toEqual({ reason: 'outside' })
    if (await tryFileSymlink(join(base, 'geheim.md'), join(workdir, 'docs', 'weich.md')))
      expect(await copies().locate(workdir, 'docs/weich.md')).toEqual({ reason: 'outside' })
    expect(await copies().locate(workdir, 'docs/fehlt.md')).toEqual({ reason: 'missing' })
    expect(await copies().locate(workdir, 'docs')).toEqual({ reason: 'outside' })
  })

  it('eine Datei über der Grenze wird nicht kopiert', async () => {
    await writeFile(join(workdir, 'docs', 'gross.bin'), Buffer.alloc(4 * 1024 * 1024 + 1))
    expect(await copies().locate(workdir, 'docs/gross.bin')).toEqual({ reason: 'too-large' })
  })
})

import { absolutePath, type AbsolutePath, entryPath, type EntryPath } from '@src/shared/brands'
import { chmod, link, lstat, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { PREVIEW_TEXT_BYTES } from '@src/shared/explorer'
import { readPreview } from '@src/main/explorer/preview'
import { encodeLike } from '@src/shared/text-shape'
import { lineEndingOf, saveFile } from '@src/main/explorer/save'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let root: string
let environment: AbsolutePath

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-save-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(join(environment, 'docs'), { recursive: true })
  await writeFile(join(root, 'geheim.txt'), 'geheim')
})

afterAll(() => rm(root, { recursive: true, force: true }))

/** Legt die Datei an und gibt den Stand, den ein Editor geladen hätte. */
async function load(name: EntryPath, content: string | Uint8Array): Promise<string> {
  await writeFile(join(environment, name), content)
  const preview = await readPreview(environmentFiles, environment, name)
  if (preview.kind !== 'text') throw new Error('Kein Text')
  return preview.hash
}

const onDisk = (name: string): Promise<string> => readFile(join(environment, name), 'utf8')
/** Fehlende Rechte lassen sich nur unter Unix und nicht als root herstellen. */
const noRights = process.platform === 'win32' || process.getuid?.() === 0
const NO_RIGHTS = 'nicht unter Windows und nicht als root: `chmod` entzieht dort keine Schreibrechte'

describe('encodeLike', () => {
  it('behält Zeilenende und BOM der Datei', () => {
    const bytes = (text: string, current?: string): string =>
      encodeLike(text, current === undefined ? undefined : Buffer.from(current))
    expect(bytes('a\nb\n', 'x\r\ny\r\n')).toBe('a\r\nb\r\n')
    expect(bytes('a\nb', 'x\ny')).toBe('a\nb')
    expect(bytes('a\nb', '﻿x\ny')).toBe('﻿a\nb')
    expect(bytes('a\nb')).toBe('a\nb')
  })

  it('nimmt das erste Zeilenende als maßgeblich', () => {
    expect(lineEndingOf('a\r\nb\nc')).toBe('\r\n')
    expect(lineEndingOf('a\nb\r\nc')).toBe('\n')
    expect(lineEndingOf('ohne')).toBe('\n')
  })
})

describe('saveFile', () => {
  it('schreibt den Text und gibt den neuen Stand zurück', async () => {
    const hash = await load(entryPath('a.txt'), 'alt\n')
    const result = await saveFile(environmentFiles, environment, entryPath('a.txt'), 'neu\n', hash, false)
    expect(await onDisk('a.txt')).toBe('neu\n')
    // Derselbe Stand, den ein Neulesen meldet.
    const preview = await readPreview(environmentFiles, environment, entryPath('a.txt'))
    expect(result).toEqual({ ok: true, hash: preview.kind === 'text' ? preview.hash : '' })
  })

  it('übernimmt nur nach erfolgreichem Ersetzen den vorigen Text in die lokale Historie', async () => {
    const path = entryPath('Stand.md')
    const hash = await load(path, '\ufeffAlt\r\n')
    const saved: string[] = []
    const remember = (text: string) => {
      saved.push(text)
      return false
    }
    expect(await saveFile(environmentFiles, environment, path, 'Neu', 'falsch', false, remember)).toMatchObject({
      reason: 'changed'
    })
    expect(saved).toEqual([])
    expect(await saveFile(environmentFiles, environment, path, 'Neu', hash, false, remember)).toMatchObject({
      ok: true,
      historyFailed: true
    })
    expect(saved).toEqual(['Alt\n'])
    expect(await onDisk(path)).toBe('\ufeffNeu')
  })

  it('schreibt in einen Unterordner', async () => {
    const hash = await load(entryPath('docs/b.txt'), 'alt')
    expect((await saveFile(environmentFiles, environment, entryPath('docs/b.txt'), 'neu', hash, false)).ok).toBe(true)
    expect(await onDisk('docs/b.txt')).toBe('neu')
  })

  it('behält beim Abhaken und Rückgängigmachen alle Zeilenenden und das BOM', async () => {
    const path = entryPath('Liste.md')
    const original = '\ufeff- [ ] A\r\n- [X] B\n- [ ] C\r'
    const hash = await load(path, original)
    const saved = await saveFile(environmentFiles, environment, path, '- [x] A\n- [X] B\n- [ ] C\n', hash, false)
    expect(await onDisk(path)).toBe('\ufeff- [x] A\r\n- [X] B\n- [ ] C\r')
    if (!saved.ok) throw new Error(saved.message)
    const undone = await saveFile(environmentFiles, environment, path, '- [ ] A\n- [X] B\n- [ ] C\n', saved.hash, false)
    expect(undone).toEqual({ ok: true, hash })
    expect(await onDisk(path)).toBe(original)
  })

  it('behält CRLF und den fehlenden abschließenden Zeilenumbruch', async () => {
    const hash = await load(entryPath('crlf.txt'), 'eins\r\nzwei')
    await saveFile(environmentFiles, environment, entryPath('crlf.txt'), 'eins\nzwei\ndrei', hash, false)
    expect(await onDisk('crlf.txt')).toBe('eins\r\nzwei\r\ndrei')
  })

  it('behält den abschließenden Zeilenumbruch und entfernt ihn, wenn der Text ihn nicht hat', async () => {
    const hash = await load(entryPath('ende.txt'), 'a\n')
    const next = await saveFile(environmentFiles, environment, entryPath('ende.txt'), 'a\nb\n', hash, false)
    expect(await onDisk('ende.txt')).toBe('a\nb\n')
    if (!next.ok) throw new Error('Speichern ging nicht')
    await saveFile(environmentFiles, environment, entryPath('ende.txt'), 'a\nb', next.hash, false)
    expect(await onDisk('ende.txt')).toBe('a\nb')
  })

  it('behält die BOM', async () => {
    const hash = await load(
      entryPath('bom.txt'),
      Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('Grüße')])
    )
    await saveFile(environmentFiles, environment, entryPath('bom.txt'), 'Grüße!', hash, false)
    expect([...(await readFile(join(environment, 'bom.txt'))).subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect((await onDisk('bom.txt')).slice(1)).toBe('Grüße!')
  })

  it('behält BOM, CRLF und den fehlenden Zeilenumbruch zusammen, und der Editor sieht das BOM nicht', async () => {
    await writeFile(
      join(environment, 'windows.txt'),
      Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('eins\r\nzwei')])
    )
    const preview = await readPreview(environmentFiles, environment, entryPath('windows.txt'))
    if (preview.kind !== 'text') throw new Error('Kein Text')
    expect(preview.text).toBe('eins\r\nzwei')
    await saveFile(environmentFiles, environment, entryPath('windows.txt'), 'eins\nzwei!\ndrei', preview.hash, false)
    // Das BOM als \ufeff geschrieben, damit das unsichtbare Zeichen im Quelltext nicht verloren geht.
    expect((await readFile(join(environment, 'windows.txt'))).toString('hex')).toBe(
      Buffer.from('\ufeffeins\r\nzwei!\r\ndrei').toString('hex')
    )
  })

  it('schreibt nichts, wenn sich die Datei inzwischen geändert hat', async () => {
    const hash = await load(entryPath('konflikt.txt'), 'geladen')
    await writeFile(join(environment, 'konflikt.txt'), 'von außen')
    expect(
      await saveFile(environmentFiles, environment, entryPath('konflikt.txt'), 'meine', hash, false)
    ).toMatchObject({
      ok: false,
      reason: 'changed'
    })
    expect(await onDisk('konflikt.txt')).toBe('von außen')
    // Mit ausdrücklicher Zustimmung geht es.
    expect((await saveFile(environmentFiles, environment, entryPath('konflikt.txt'), 'meine', hash, true)).ok).toBe(
      true
    )
    expect(await onDisk('konflikt.txt')).toBe('meine')
  })

  it('merkt eine Änderung von außen hinter dem ersten MiB (dateien/25)', async () => {
    const big = Buffer.alloc(PREVIEW_TEXT_BYTES + 4096, 'a')
    const hash = await load(entryPath('gross.txt'), big)
    const changed = Buffer.from(big)
    changed[PREVIEW_TEXT_BYTES + 2048] = 'b'.charCodeAt(0)
    await writeFile(join(environment, 'gross.txt'), changed)
    expect(await saveFile(environmentFiles, environment, entryPath('gross.txt'), 'klein', hash, false)).toMatchObject({
      ok: false,
      reason: 'changed'
    })
    expect((await readFile(join(environment, 'gross.txt'))).equals(changed)).toBe(true)
  })

  it('behält den Modus der Datei (dateien/25)', async ({ skip }) => {
    skip(process.platform === 'win32', 'nicht unter Windows: Dort gibt es keine Unix-Modi')
    const hash = await load(entryPath('skript.sh'), '#!/bin/sh\n')
    await chmod(join(environment, 'skript.sh'), 0o750)
    expect(
      (await saveFile(environmentFiles, environment, entryPath('skript.sh'), '#!/bin/sh\necho neu\n', hash, false)).ok
    ).toBe(true)
    expect((await stat(join(environment, 'skript.sh'))).mode & 0o777).toBe(0o750)
    expect(await onDisk('skript.sh')).toBe('#!/bin/sh\necho neu\n')
  })

  it('ersetzt die Datei: ein harter Verweis behält den alten Stand (dateien/25, bewusst)', async () => {
    const hash = await load(entryPath('verknuepft.txt'), 'alt')
    await link(join(environment, 'verknuepft.txt'), join(environment, 'zweiter-name.txt'))
    expect((await saveFile(environmentFiles, environment, entryPath('verknuepft.txt'), 'neu', hash, false)).ok).toBe(
      true
    )
    expect(await onDisk('verknuepft.txt')).toBe('neu')
    expect(await onDisk('zweiter-name.txt')).toBe('alt')
  })

  it('merkt auch, dass eine geladene Datei inzwischen leer ist', async () => {
    const hash = await load(entryPath('geleert.txt'), 'Inhalt')
    await writeFile(join(environment, 'geleert.txt'), '')
    expect(await saveFile(environmentFiles, environment, entryPath('geleert.txt'), 'neu', hash, false)).toMatchObject({
      reason: 'changed'
    })
  })

  it('legt eine während des Markdown-Vergleichs gelöschte Datei nicht ungefragt neu an', async () => {
    const path = entryPath('Vergleich.md')
    const hash = await load(path, 'Alt')
    await rm(join(environment, path))
    expect(await saveFile(environmentFiles, environment, path, 'Lokal', hash, false)).toMatchObject({
      reason: 'changed'
    })
    await expect(onDisk(path)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('legt eine gelöschte Datei an ihrem Pfad neu an', async () => {
    const hash = await load(entryPath('weg.txt'), 'alt')
    await rm(join(environment, 'weg.txt'))
    expect((await saveFile(environmentFiles, environment, entryPath('weg.txt'), 'neu\n', hash, false)).ok).toBe(true)
    expect(await onDisk('weg.txt')).toBe('neu\n')
  })

  it('legt keine Datei an, wenn dort inzwischen eine liegt und nichts erwartet war', async () => {
    await load(entryPath('da.txt'), 'da')
    expect(await saveFile(environmentFiles, environment, entryPath('da.txt'), 'neu', null, false)).toMatchObject({
      reason: 'changed'
    })
  })

  it('meldet einen fehlenden Ordner', async () => {
    expect(await saveFile(environmentFiles, environment, entryPath('nirgends/x.txt'), 'a', 'x', false)).toMatchObject({
      ok: false,
      reason: 'failed'
    })
  })

  it.each(['../geheim.txt', '', 'docs/../../geheim.txt', '/etc/hosts'])('schreibt nicht nach %j', async (entry) => {
    const result = await saveFile(environmentFiles, environment, entryPath(entry), 'x', 'x', true)
    expect(result.ok).toBe(false)
    expect(await readFile(join(root, 'geheim.txt'), 'utf8')).toBe('geheim')
  })

  it('folgt keinem Verweis nach außen', async () => {
    if (!(await tryFileSymlink(join(root, 'geheim.txt'), join(environment, 'nach-aussen.txt')))) return
    const result = await saveFile(environmentFiles, environment, entryPath('nach-aussen.txt'), 'x', 'x', true)
    expect(result).toMatchObject({ ok: false, reason: 'failed' })
    expect(await readFile(join(root, 'geheim.txt'), 'utf8')).toBe('geheim')
  })

  it('schreibt weder neu noch ersetzend durch einen Ordner-Verweis nach außen (architecture/37)', async () => {
    await symlink(root, join(environment, 'raus-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(
      await saveFile(environmentFiles, environment, entryPath('raus-ordner/geheim.txt'), 'x', null, true)
    ).toMatchObject({
      ok: false,
      reason: 'failed'
    })
    expect(
      await saveFile(environmentFiles, environment, entryPath('raus-ordner/neu.txt'), 'x', null, false)
    ).toMatchObject({
      ok: false,
      reason: 'failed'
    })
    expect(await readFile(join(root, 'geheim.txt'), 'utf8')).toBe('geheim')
    await expect(lstat(join(root, 'neu.txt'))).rejects.toThrow()
  })

  it('schreibt über einen Verweis in die Umgebung ins Ziel', async () => {
    const hash = await load(entryPath('ziel.txt'), 'alt')
    if (!(await tryFileSymlink(join(environment, 'ziel.txt'), join(environment, 'nach-innen.txt')))) return
    expect((await saveFile(environmentFiles, environment, entryPath('nach-innen.txt'), 'neu', hash, false)).ok).toBe(
      true
    )
    expect(await onDisk('ziel.txt')).toBe('neu')
  })

  it('schützt die UTF-8-Grenze für Markdown einschließlich vier Byte langer Zeichen', async () => {
    const entry = entryPath('Grenze.md')
    const hash = await load(entry, 'alt')
    const exact = 'a'.repeat(PREVIEW_TEXT_BYTES - 4) + '🌊'
    expect(Buffer.byteLength(exact)).toBe(PREVIEW_TEXT_BYTES)
    const saved = await saveFile(environmentFiles, environment, entry, exact, hash, false)
    if (!saved.ok) throw new Error(saved.reason)
    expect(await saveFile(environmentFiles, environment, entry, exact + 'a', saved.hash, false)).toMatchObject({
      ok: false,
      reason: 'failed'
    })
    expect(await onDisk(entry)).toBe(exact)
  })

  it('verweigert auch nach externer Vergrößerung auf 5 MiB eine Teilfassung und erhält die Datei', async () => {
    const entry = entryPath('Wachstum.md')
    const hash = await load(entry, 'alt')
    const large = 'x'.repeat(5 * PREVIEW_TEXT_BYTES - 4) + '🌊'
    await writeFile(join(environment, entry), large)
    expect(await saveFile(environmentFiles, environment, entry, 'lokal', hash, false)).toMatchObject({
      ok: false,
      reason: 'changed'
    })
    expect(await saveFile(environmentFiles, environment, entry, 'lokal', hash, true)).toMatchObject({ ok: false })
    expect(await onDisk(entry)).toBe(large)
  })

  it('schreibt keine Datei über 1 MB', async () => {
    const hash = await load(entryPath('klein.txt'), 'a')
    const result = await saveFile(
      environmentFiles,
      environment,
      entryPath('klein.txt'),
      'a'.repeat(PREVIEW_TEXT_BYTES + 1),
      hash,
      false
    )
    expect(result).toMatchObject({ ok: false, reason: 'failed' })
    expect(await onDisk('klein.txt')).toBe('a')
  })

  it('meldet fehlende Rechte und lässt die Datei unverändert', async ({ skip }) => {
    skip(noRights, NO_RIGHTS)
    const hash = await load(entryPath('schreibgeschuetzt.txt'), 'alt')
    await chmod(join(environment, 'schreibgeschuetzt.txt'), 0o444)
    expect(
      await saveFile(environmentFiles, environment, entryPath('schreibgeschuetzt.txt'), 'neu', hash, false)
    ).toEqual({
      ok: false,
      reason: 'failed',
      message: 'Die Datei oder das Laufwerk ist schreibgeschützt.'
    })
    expect(await onDisk('schreibgeschuetzt.txt')).toBe('alt')
  })

  it('meldet fehlende Rechte am Ordner, für eine neue und eine vorhandene Datei (architecture/54)', async ({
    skip
  }) => {
    skip(noRights, NO_RIGHTS)
    await mkdir(join(environment, 'gesperrt'))
    const hash = await load(entryPath('gesperrt/da.txt'), 'alt')
    await chmod(join(environment, 'gesperrt'), 0o555)
    try {
      const denied = { ok: false, reason: 'failed', message: 'Dafür fehlen die Rechte.' }
      expect(await saveFile(environmentFiles, environment, entryPath('gesperrt/neu.txt'), 'neu', null, false)).toEqual(
        denied
      )
      expect(await saveFile(environmentFiles, environment, entryPath('gesperrt/da.txt'), 'neu', hash, false)).toEqual(
        denied
      )
      expect(await onDisk('gesperrt/da.txt')).toBe('alt')
    } finally {
      await chmod(join(environment, 'gesperrt'), 0o755)
    }
  })

  it('lehnt ungültige Eingaben ab', async () => {
    expect(await saveFile(environmentFiles, environment, entryPath('a.txt'), 5, 'x', false)).toMatchObject({
      ok: false
    })
    expect(await saveFile(environmentFiles, environment, entryPath('a.txt'), 'x', 5, false)).toMatchObject({
      ok: false
    })
  })
})

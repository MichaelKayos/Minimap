import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteEntries, probeMove, removeEntry, type DeleteOps } from '../../../../src/main/explorer/delete'

const windows = process.platform === 'win32'

/** Eine Umgebung mit Dateien, einem Ordner und Verweisen nach außen. */
let root: string
let env: string
let outside: string

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-loeschen-')))
  env = join(root, 'Umgebung')
  outside = join(root, 'Draußen')
  await mkdir(join(env, 'src', 'tief'), { recursive: true })
  await mkdir(outside)
  await writeFile(join(env, 'a.md'), 'a')
  await writeFile(join(env, 'b.md'), 'b')
  await writeFile(join(env, 'src', 'tief', 'c.ts'), 'c')
  await writeFile(join(outside, 'geheim.txt'), 'geheim')
  // Verzeichnis-Verknüpfungen gehen unter Windows ohne besondere Rechte.
  await symlink(outside, join(env, 'nach-draussen'), 'junction')
  await symlink(outside, join(env, 'src', 'auch-draussen'), 'junction')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

/** Wie der Papierkorb, nur ohne ihn: Der Eintrag ist danach fort. */
const ops = (overrides: Partial<DeleteOps> = {}): DeleteOps => ({
  trash: vi.fn(removeEntry),
  remove: vi.fn(removeEntry),
  ...overrides
})

const outsideIntact = async (): Promise<void> => {
  expect(await readFile(join(outside, 'geheim.txt'), 'utf8')).toBe('geheim')
}

describe('deleteEntries', () => {
  it('legt Dateien und Ordner in den Papierkorb, den Pfad des Eintrags selbst', async () => {
    const used = ops()
    const outcomes = await deleteEntries(env, ['a.md', 'src'], false, used)
    expect(outcomes).toEqual([
      { path: 'a.md', result: 'deleted' },
      { path: 'src', result: 'deleted' }
    ])
    expect(used.trash).toHaveBeenCalledWith(join(env, 'a.md'))
    expect(used.remove).not.toHaveBeenCalled()
    expect((await readdir(env)).sort()).toEqual(['b.md', 'nach-draussen'])
    await outsideIntact()
  })

  it('löscht nie die Umgebung selbst und nichts außerhalb, auch nicht über einen Verweis', async () => {
    const used = ops()
    const outcomes = await deleteEntries(env, ['', '.', '..', '../Draußen', 'nach-draussen/geheim.txt'], false, used)
    expect(outcomes.map(({ result }) => result)).toEqual(['refused', 'refused', 'refused', 'refused', 'refused'])
    expect(used.trash).not.toHaveBeenCalled()
    await outsideIntact()
  })

  it('entfernt einen Verweis nach außen nur als Verweis', async () => {
    const outcomes = await deleteEntries(env, ['nach-draussen'], false, ops())
    expect(outcomes).toEqual([{ path: 'nach-draussen', result: 'deleted' }])
    expect(await readdir(env)).not.toContain('nach-draussen')
    await outsideIntact()
  })

  it('meldet einen Eintrag, den es nicht mehr gibt, als schon fort', async () => {
    expect(await deleteEntries(env, ['weg.md'], false, ops())).toEqual([{ path: 'weg.md', result: 'gone' }])
  })

  it('löscht die übrigen, wenn einer gesperrt ist, und nennt den Grund', async () => {
    const trash = vi.fn(async (path: string) => {
      if (path.endsWith('a.md')) throw new Error('EBUSY: resource busy or locked')
      await removeEntry(path)
    })
    const outcomes = await deleteEntries(env, ['a.md', 'b.md'], false, ops({ trash }))
    expect(outcomes).toEqual([
      { path: 'a.md', result: 'failed', reason: 'EBUSY: resource busy or locked' },
      { path: 'b.md', result: 'deleted' }
    ])
  })

  it('löscht ohne Papierkorb nichts endgültig, sondern meldet es zur Rückfrage', async () => {
    const used = ops({ trash: vi.fn().mockRejectedValue(new Error('Unable to find or create trash directory')) })
    const outcomes = await deleteEntries(env, ['a.md'], false, used)
    expect(outcomes).toEqual([
      { path: 'a.md', result: 'no-trash', reason: 'Unable to find or create trash directory' }
    ])
    expect(used.remove).not.toHaveBeenCalled()
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('a')
  })

  it('meldet einen gesperrten Eintrag als Fehler, auch wenn die Meldung es nicht sagt', async () => {
    // So meldet Windows eine gesperrte Datei aus `shell.trashItem`.
    const trash = vi.fn().mockRejectedValue(new Error('Operation was aborted'))
    const probe = vi.fn().mockResolvedValue("EBUSY: resource busy or locked, rename 'a.md'")
    const used = ops({ trash, probe })
    expect(await deleteEntries(env, ['a.md'], false, used)).toEqual([
      { path: 'a.md', result: 'failed', reason: "EBUSY: resource busy or locked, rename 'a.md'" }
    ])
    expect(used.remove).not.toHaveBeenCalled()
  })

  it('verwechselt die Umgebung nicht mit anderer Schreibweise ihres Namens', async () => {
    const outcomes = await deleteEntries(env, [`../${basename(env).toUpperCase()}`], false, ops())
    expect(outcomes[0]!.result).toBe('refused')
    expect(await readdir(env)).toContain('a.md')
  })

  it('entfernt einen Verweis auf die Umgebung selbst nur als Verweis', async () => {
    await symlink(env, join(env, 'zurueck'), 'junction')
    expect(await deleteEntries(env, ['zurueck'], false, ops())).toEqual([{ path: 'zurueck', result: 'deleted' }])
    expect((await readdir(env)).sort()).toEqual(['a.md', 'b.md', 'nach-draussen', 'src'])
  })

  it('löscht nach der Rückfrage endgültig und meldet Fehler dabei als gescheitert', async () => {
    expect(await deleteEntries(env, ['a.md'], true, ops())).toEqual([{ path: 'a.md', result: 'deleted' }])
    const remove = vi.fn().mockRejectedValue(new Error('irgendwas'))
    expect(await deleteEntries(env, ['b.md'], true, ops({ remove }))).toEqual([
      { path: 'b.md', result: 'failed', reason: 'irgendwas' }
    ])
  })

  it('zählt einen Fehler, nach dem der Eintrag trotzdem fort ist, als gelöscht', async () => {
    const trash = vi.fn(async (path: string) => {
      await removeEntry(path)
      throw new Error('seltsam')
    })
    expect(await deleteEntries(env, ['a.md'], false, ops({ trash }))).toEqual([{ path: 'a.md', result: 'deleted' }])
  })
})

describe('removeEntry', () => {
  it('folgt beim endgültigen Löschen eines Ordners keinem Verweis darin', async () => {
    await removeEntry(join(env, 'src'))
    expect(await readdir(env)).not.toContain('src')
    await outsideIntact()
  })

  it('löscht einen Verweis auf einen Ordner nur als Verweis', async () => {
    await removeEntry(join(env, 'nach-draussen'))
    expect(await readdir(env)).not.toContain('nach-draussen')
    await outsideIntact()
  })
})

describe('probeMove', () => {
  it('lässt einen beweglichen Eintrag, wie er war', async () => {
    expect(await probeMove(join(env, 'src'))).toBeUndefined()
    expect((await readdir(env)).sort()).toEqual(['a.md', 'b.md', 'nach-draussen', 'src'])
  })

  it.skipIf(!windows)('erkennt eine gesperrte Datei und einen Ordner mit ihr', async () => {
    const file = join(env, 'src', 'tief', 'c.ts')
    const lock = spawn('powershell', ['-NoProfile', '-Command',
      `$f=[IO.File]::Open('${file}','Open','Read','None'); Write-Output bereit; Start-Sleep 30`])
    try {
      await new Promise<void>((resolve) => lock.stdout.on('data', (data) => String(data).includes('bereit') && resolve()))
      expect(await probeMove(file)).toMatch(/EBUSY|EPERM|EACCES/)
      expect(await probeMove(join(env, 'src'))).toMatch(/EBUSY|EPERM|EACCES/)
      expect((await readdir(join(env, 'src', 'tief')))).toEqual(['c.ts'])
    } finally {
      lock.kill()
      await once(lock, 'exit')
    }
  }, 30_000)
})

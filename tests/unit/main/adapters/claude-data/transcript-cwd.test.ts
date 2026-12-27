import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { claudeData } from '@src/main/adapters/claude-data'
import { readTranscriptCwd, transcriptCwds } from '@src/main/adapters/claude-data/transcript-cwd'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

vi.mock('@anthropic-ai/claude-agent-sdk', () => ({}))

const root = mkdtempSync(join(tmpdir(), 'minimap-cwd-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const windowsPath = 'C:\\Projects\\Minimap'
const derived = JSON.stringify({ type: 'derived-from', sessions: [{ id: 'vorher', via: 'clear' }] })
/** Wie nach `/clear` in der Desktop-App: Die erste Nachricht trägt ein Bild, `cwd` steht dahinter. */
const withImage = (cwd: string, imageBytes: number): string =>
  JSON.stringify({
    type: 'user',
    message: { role: 'user', content: [{ type: 'image', source: { data: 'A'.repeat(imageBytes) } }] },
    cwd
  })

function transcript(name: string, lines: string[]): string {
  const file = join(root, name)
  writeFileSync(file, `${lines.join('\n')}\n`)
  return file
}

describe('Arbeitsordner aus dem Transkript', () => {
  it('findet cwd hinter einem großen Bild in der ersten Nachricht, auch mit Escapes', async () => {
    const file = transcript('bild.jsonl', [derived, withImage(windowsPath, 400 * 1024)])
    expect(await readTranscriptCwd(file)).toBe(windowsPath)
  })

  it('findet die Marke auch, wenn sie über die Grenze zweier Stücke reicht', async () => {
    // Die Marke beginnt einige Bytes vor dem Ende des ersten Stücks (256 KiB).
    for (const shift of [1, 3, 6]) {
      const before = '{"type":"user","pad":"'
      const padding = 256 * 1024 - shift - before.length - '",'.length
      const line = `${before}${'x'.repeat(padding)}","cwd":"/home/a"}`
      const file = transcript(`grenze-${shift}.jsonl`, [line])
      expect(await readTranscriptCwd(file)).toBe('/home/a')
    }
  })

  it('liefert nichts ohne cwd oder hinter der Grenze', async () => {
    expect(await readTranscriptCwd(transcript('ohne.jsonl', [derived]))).toBeUndefined()
    const far = transcript('weit.jsonl', [withImage('/home/a', 100 * 1024)])
    expect(await readTranscriptCwd(far, 64 * 1024)).toBeUndefined()
  })

  it('findet den Arbeitsordner auch nach dem Ergänzen eines unvollständigen Transkripts', async () => {
    const home = join(root, 'home')
    mkdirSync(join(home, 'projects', 'C--Projects-Minimap'), { recursive: true })
    const file = join(home, 'projects', 'C--Projects-Minimap', 'neu.jsonl')
    writeFileSync(file, `${derived}\n`)
    const cwdOf = transcriptCwds(home)

    expect(await cwdOf(sid('neu'))).toBeUndefined()
    appendFileSync(file, `${withImage(windowsPath, 100 * 1024)}\n`)
    expect(await cwdOf(sid('neu'))).toBe(windowsPath)
    expect(await cwdOf(sid('fehlt'))).toBeUndefined()
  })

  it('verwirft den bisherigen Arbeitsordner bei Austausch, Verschieben oder doppelter ID', async () => {
    const home = join(root, 'wechsel')
    const first = join(home, 'projects', 'a', 'wechsel.jsonl')
    const second = join(home, 'projects', 'b', 'wechsel.jsonl')
    for (const folder of ['a', 'b']) mkdirSync(join(home, 'projects', folder), { recursive: true })
    const id = sid('wechsel')
    const cwdOf = transcriptCwds(home)
    writeFileSync(first, withImage('/a', 100 * 1024))
    expect(await cwdOf(id)).toBe('/a')
    writeFileSync(first, withImage('/b', 100 * 1024))
    expect(await cwdOf(id)).toBe('/b')
    writeFileSync(second, withImage('/c', 100 * 1024))
    expect(await cwdOf(id)).toBeUndefined()
    rmSync(first)
    expect(await cwdOf(id)).toBe('/c')
    rmSync(second)
    expect(await cwdOf(id)).toBeUndefined()
  })

  it('ergänzt den Arbeitsordner, wenn das SDK keinen nennt, und lässt Sessions ohne Fund weg', async () => {
    const home = join(root, 'sdk-home')
    mkdirSync(join(home, 'projects', 'p'), { recursive: true })
    writeFileSync(
      join(home, 'projects', 'p', 'nach-clear.jsonl'),
      `${derived}\n${withImage(windowsPath, 100 * 1024)}\n`
    )
    const data = claudeData(
      { claudeDir: () => home, desktopSessionsDirs: () => [] } as unknown as Parameters<typeof claudeData>[0],
      { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
      fakeFileWatcher(),
      {
        listSessions: async () => [
          { sessionId: 'mit', cwd: '/home/a', summary: '', lastModified: 1 },
          { sessionId: 'nach-clear', summary: 'Titel', lastModified: 2 },
          { sessionId: 'unbekannt', summary: '', lastModified: 3 }
        ],
        getSessionInfo: async (sessionId) => ({ sessionId, summary: 'Titel', lastModified: 2 }),
        renameSession: vi.fn(),
        archiveSession: vi.fn()
      }
    )

    expect(await data.getSessionInfo(sid('nach-clear'))).toMatchObject({ cwd: windowsPath })
    expect(await data.getSessionInfo(sid('unbekannt'))).toBeUndefined()
    expect(await data.listSessions()).toEqual([
      { sessionId: 'mit', cwd: '/home/a', summary: '', lastModified: 1 },
      { sessionId: 'nach-clear', cwd: windowsPath, summary: 'Titel', lastModified: 2 }
    ])
    writeFileSync(join(home, 'projects', 'p', 'nach-clear.jsonl'), withImage('/anderswo', 100 * 1024))
    expect(await data.getSessionInfo(sid('nach-clear'))).toMatchObject({ cwd: '/anderswo' })
    expect((await data.listSessions()).find((row) => row.sessionId === 'nach-clear')?.cwd).toBe('/anderswo')
  })
})

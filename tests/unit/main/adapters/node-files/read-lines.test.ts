// Ein Ausschnitt der Zeilen einer Textdatei auf der Platte, ohne sie ganz zu laden (ollama-integration/05, G14).
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { OWN_TOOL_LIMITS } from '@src/shared/local-agent/tools'

let folder: AbsolutePath
const read = (name: string, from: number, count: number, maxBytes?: number) =>
  environmentFiles.readLines(folder, entryPath(name), { from, count }, maxBytes ? { maxBytes } : {})

// Über 1 MB und über mehrere Stücke von 64 KiB: rund 2,4 MB in 100 000 Zeilen.
const big = Array.from({ length: 100_000 }, (_, index) => `zeile ${index + 1} ${'x'.repeat(14)}`).join('\n') + '\n'

// Die Stücke des Adapters sind 64 KiB groß: 655 Zeilen zu 100 Bytes füllen die ersten 65 500, die Zeile 656 trifft
// mit ihrem letzten Byte (oder Zeichen) die Grenze bei 65 536.
const CHUNK = 64 * 1024
const before = ('z'.repeat(98) + '\r\n').repeat(655)
const atBoundary = {
  // `\r` ist das letzte Byte des ersten Stücks, `\n` das erste des zweiten.
  crlf: before + 'w'.repeat(35) + '\r\ndanach\n',
  // `ä` (zwei Bytes) liegt halb im ersten, halb im zweiten Stück.
  utf8: before + 'w'.repeat(35) + 'ä\ndanach\n',
  // Zeile 656 endet genau am Ende des ersten Stücks; danach über 1 MB, damit das Lesen dort aufhören darf.
  exact: before + 'w'.repeat(35) + '\n' + big
}

beforeAll(async () => {
  folder = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-read-lines-'))))
  await writeFile(join(folder, 'gross.txt'), big)
  await writeFile(join(folder, 'klein.txt'), 'eins\r\nzwei\n\ndrei')
  await writeFile(join(folder, 'leer.txt'), '')
  await writeFile(join(folder, 'binär.bin'), Buffer.from([0x61, 0x00, 0x62]))
  await writeFile(join(folder, 'latin1.txt'), Buffer.from([0x61, 0xe4, 0x0a]))
  await writeFile(join(folder, 'lang.txt'), 'y'.repeat(200_000) + '\nzwei\n')
  for (const [name, text] of Object.entries(atBoundary)) await writeFile(join(folder, `${name}.txt`), text)
  await mkdir(join(folder, 'ordner'))
})

afterAll(() => rm(folder, { recursive: true, force: true }))

describe('readLines (Datei-Port)', () => {
  it('liest einen Ausschnitt aus einer Datei über 1 MB; die Zahl aller Zeilen bleibt offen', async () => {
    expect(big.length).toBeGreaterThan(1_000_000)
    expect(await environmentFiles.readText(folder, entryPath('gross.txt'))).toEqual({ reason: 'too-large' })
    expect(await read('gross.txt', 50_001, 2)).toEqual({
      lines: [`zeile 50001 ${'x'.repeat(14)}`, `zeile 50002 ${'x'.repeat(14)}`],
      more: true
    })
    expect(await read('gross.txt', 99_999, 5)).toEqual({
      lines: [`zeile 99999 ${'x'.repeat(14)}`, `zeile 100000 ${'x'.repeat(14)}`],
      more: false,
      total: 100_000
    })
    expect(await read('gross.txt', 100_001, 5)).toEqual({ lines: [], more: false, total: 100_000 })
  })

  it('nennt bei kleinen Dateien die Zahl aller Zeilen; `\\r\\n` und ein letztes Zeilenende wie bei readText', async () => {
    expect(await read('klein.txt', 1, 2)).toEqual({ lines: ['eins', 'zwei'], more: true, total: 4 })
    expect(await read('klein.txt', 3, 10)).toEqual({ lines: ['', 'drei'], more: false, total: 4 })
    expect(await read('leer.txt', 1, 10)).toEqual({ lines: [], more: false, total: 0 })
  })

  it('liest über die Grenze zweier Stücke: `\\r\\n` geteilt, ein Zeichen geteilt, eine Zeile genau am Ende', async () => {
    expect(Buffer.byteLength(before + 'w'.repeat(35))).toBe(CHUNK - 1)
    expect(await read('crlf.txt', 655, 3)).toEqual({
      lines: ['z'.repeat(98), 'w'.repeat(35), 'danach'],
      more: false,
      total: 657
    })
    expect(await read('utf8.txt', 656, 2)).toEqual({ lines: [`${'w'.repeat(35)}ä`, 'danach'], more: false, total: 657 })
    expect(Buffer.byteLength(atBoundary.exact.slice(0, before.length + 36))).toBe(CHUNK)
    const exact = await read('exact.txt', 656, 1)
    expect(exact).toEqual({ lines: ['w'.repeat(35)], more: true })
    expect(await read('exact.txt', 657, 1)).toEqual({ lines: [`zeile 1 ${'x'.repeat(14)}`], more: true })
  })

  // Ein Zeichen über der Grenze von `read_file`: So sieht das Werkzeug noch, dass es kürzen und `…` setzen muss.
  it('kürzt eine sehr lange Zeile auf ein Zeichen über der Zeilengrenze der Werkzeuge, statt sie ganz zu halten', async () => {
    const range = await read('lang.txt', 1, 2)
    expect(range).toMatchObject({ lines: ['y'.repeat(OWN_TOOL_LIMITS.lineLength + 1), 'zwei'], more: false, total: 2 })
  })

  it('gibt die Gründe des Ports: kein Text, Ordner, fehlt, zu groß, draußen', async () => {
    expect(await read('binär.bin', 1, 10)).toEqual({ reason: 'not-text' })
    expect(await read('latin1.txt', 1, 10)).toEqual({ reason: 'not-text' })
    expect(await read('ordner', 1, 10)).toEqual({ reason: 'not-a-file' })
    expect(await read('fehlt.txt', 1, 10)).toEqual({ reason: 'missing' })
    expect(await read('gross.txt', 1, 10, 1000)).toEqual({ reason: 'too-large' })
    expect(await read('../x.txt', 1, 10)).toEqual({ reason: 'outside' })
  })
})

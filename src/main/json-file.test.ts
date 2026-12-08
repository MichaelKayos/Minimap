import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { asObject, readJsonFile, writeJsonFile } from './json-file'

let folder: string | undefined
afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

/** Ein eigener Node-Prozess, der `count`-mal dieselbe Datei schreibt. */
function writer(file: string, name: string, count: number): Promise<{ code: number; stderr: string }> {
  const module = pathToFileURL(resolve(import.meta.dirname, 'json-file.ts')).href
  const script = `const { writeJsonFile } = await import(${JSON.stringify(module)});
for (let i = 1; i <= ${count}; i++) writeJsonFile(${JSON.stringify(file)}, { writer: ${JSON.stringify(name)}, i })`
  return new Promise((done) => {
    execFile(process.execPath, ['--input-type=module', '-e', script], (error, _stdout, stderr) =>
      done({ code: error ? Number(error.code ?? 1) : 0, stderr }))
  })
}

describe('JSON-Dateien der App', () => {
  it('schreibt und liest', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    const file = join(folder, 'a', 'b.json')
    writeJsonFile(file, { x: 1 })
    writeJsonFile(file, { x: 2 })
    expect(readJsonFile(file)).toEqual({ x: 2 })
    expect(readdirSync(join(folder, 'a'))).toEqual(['b.json'])
  })

  it('zwei Schreiber auf dieselbe Datei werfen nicht und hinterlassen ganzes JSON', async () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    const file = join(folder, 'state.json')
    const results = await Promise.all([writer(file, 'a', 200), writer(file, 'b', 200)])
    expect(results).toEqual([{ code: 0, stderr: '' }, { code: 0, stderr: '' }])
    const last = readJsonFile(file) as { writer: string; i: number }
    expect(last).toEqual({ writer: expect.stringMatching(/^[ab]$/), i: 200 })
    expect(readdirSync(folder)).toEqual(['state.json'])
  }, 30_000)

  it('gibt ohne Datei und bei Inhalt, der kein JSON ist, undefined zurück', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    expect(readJsonFile(join(folder, 'fehlt.json'))).toBeUndefined()
    const broken = join(folder, 'kaputt.json')
    writeFileSync(broken, '{ "x": 1')
    expect(readJsonFile(broken)).toBeUndefined()
    writeFileSync(broken, '')
    expect(readJsonFile(broken)).toBeUndefined()
    // Unter einer Datei kann keine liegen: auf jedem System „fehlt“ (ENOENT bzw. ENOTDIR).
    expect(readJsonFile(join(broken, 'unten.json'))).toBeUndefined()
  })

  it('wirft, wenn die Datei da, aber nicht lesbar ist: Sonst würde ihr Inhalt überschrieben', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    // Ein Ordner unter dem Namen lässt sich nicht als Datei lesen.
    const unreadable = join(folder, 'ordner.json')
    mkdirSync(unreadable)
    expect(() => readJsonFile(unreadable)).toThrow()
  })

  it('lässt nach einem gescheiterten Ersetzen keinen Entwurf liegen und das Ziel heil', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-'))
    // Ein Ordner mit Inhalt lässt sich nicht durch eine Datei ersetzen.
    const target = join(folder, 'ziel.json')
    mkdirSync(target)
    writeFileSync(join(target, 'drin.txt'), 'bleibt')
    expect(() => writeJsonFile(target, { x: 1 })).toThrow()
    expect(readdirSync(folder)).toEqual(['ziel.json'])
    expect(readFileSync(join(target, 'drin.txt'), 'utf8')).toBe('bleibt')
  })
})

describe('asObject', () => {
  it('nimmt nur echte Objekte, alles andere gilt als leeres', () => {
    const object = { a: 1 }
    expect(asObject(object)).toBe(object)
    for (const value of [undefined, null, 0, 1, '', 'text', true, [], [1, 2]]) {
      expect(asObject(value)).toEqual({})
    }
  })
})

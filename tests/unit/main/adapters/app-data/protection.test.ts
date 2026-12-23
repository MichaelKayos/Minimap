import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'

let root: string
const file = APP_FILES.settings
const path = () => join(root, file)
const data = createAppData(path)
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'minimap-profil-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('unterscheidet fehlende und unlesbare Dateien in allen drei Lesewegen', () => {
  expect(data.read(file)).toBeUndefined()
  expect(data.inspect(file)).toEqual({ kind: 'missing' })
  expect(data.readChecked(file)).toEqual({ ok: true, value: undefined })
  mkdirSync(path())
  expect(() => data.read(file)).toThrow()
  expect(data.inspect(file)).toEqual({ kind: 'unavailable' })
  expect(data.readChecked(file)).toEqual({ ok: false, reason: 'io' })
})

it.each([
  ['{', undefined, 'corrupt'],
  ['[]', [], 'corrupt'],
  ['{"version":2,"extra":1}', { extra: 1 }, 'unsupported-version']
] as const)('bewahrt %s bei geschützter Änderung bytegenau', (raw, legacy, reason) => {
  writeFileSync(path(), raw)
  expect(data.read(file)).toEqual(legacy)
  expect(data.inspect(file)).toEqual({ kind: 'unavailable' })
  expect(data.readChecked(file)).toEqual({ ok: false, reason })
  const change = vi.fn()
  data.update(file, change, { onCorrupt: 'preserve' })
  expect(change).not.toHaveBeenCalled()
  expect(readdirSync(root)).toEqual([file])
  expect(readFileSync(path(), 'utf8')).toBe(raw)
})

it('meldet den abgelehnten Schlüssel einer neueren Fassung', () => {
  const newer = '{"version":42,"language":"en"}'
  writeFileSync(path(), newer)
  expect(data.setKey(file, 'language', 'de')).toBe(false)
  expect(readFileSync(path(), 'utf8')).toBe(newer)
})

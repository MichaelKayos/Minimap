import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonPullRequestWatch } from '@src/main/adapters/app-data/pull-request-watch'
import { absolutePath } from '@src/shared/brands'
import { failingAppData } from '@tests/fakes/app-data'

const root = absolutePath('/repo')
const other = absolutePath('/zweites')

describe('Stand der Pull Requests in der Ablage (workflows/71)', () => {
  it('hält je Umgebung einen Stand; eine beschädigte Datei bleibt als Sicherung', ({ onTestFinished }) => {
    const folder = mkdtempSync(join(tmpdir(), 'pr-watch-'))
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
    const store = jsonPullRequestWatch(createAppData((name) => join(folder, name)))
    expect(store.read(root)).toEqual({ value: undefined })
    expect(store.write(root, { at: 1 })).toBe(true)
    expect(store.write(other, { at: 2 })).toBe(true)
    expect(store.read(root)).toEqual({ value: { at: 1 } })
    expect(store.write(root, undefined)).toBe(true)
    expect(store.read(root)).toEqual({ value: undefined })
    expect(store.read(other)).toEqual({ value: { at: 2 } })
    writeFileSync(join(folder, 'pull-request-watch.json'), '{ kaputt')
    expect(store.read(root)).toEqual({ value: undefined })
    expect(store.write(root, { at: 3 })).toBe(true)
    expect(store.read(root)).toEqual({ value: { at: 3 } })
    expect(readdirSync(folder).some((name) => name.includes('.corrupt-'))).toBe(true)
  })

  it('sagt, wenn die Datei nicht lesbar oder nicht schreibbar ist', () => {
    const store = jsonPullRequestWatch(failingAppData({ read: 'io', write: 'io' }))
    expect(store.read(root)).toEqual({ reason: 'unavailable' })
    expect(store.write(root, {})).toBe(false)
  })
})

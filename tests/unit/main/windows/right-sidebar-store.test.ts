import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createRightSidebarStore } from '@src/main/adapters/app-data/right-sidebar-store'
import { absolutePath } from '@src/shared/brands'
import { sid as sessionId } from '@tests/fakes/session-id'

const folder = { userData: '' }
const log = { error: vi.fn() }
const appData = createAppData((name) => `${folder.userData}/${name}`)
const file = () => join(folder.userData, 'right-sidebar.json')
const projectA = absolutePath('/projekte/a')
const projectB = absolutePath('/projekte/b')

beforeEach(() => {
  folder.userData = mkdtempSync(join(tmpdir(), 'minimap-seitenleiste-'))
  log.error.mockClear()
})
afterEach(() => rmSync(folder.userData, { recursive: true, force: true }))

describe('Rechte Seitenleiste je Umgebung', () => {
  it('merkt die Wahl je Projekt und gibt sie beim nächsten Öffnen zurück', () => {
    const store = createRightSidebarStore(appData, log)
    store.remember(projectA, { kind: 'session', id: sessionId('s-a'), reading: false })
    store.remember(projectB, { kind: 'shell', shell: 'shell-b' })

    const reopened = createRightSidebarStore(appData, log)
    expect(reopened.remembered(projectA)).toEqual({ kind: 'session', id: 's-a', reading: false })
    expect(reopened.remembered(projectB)).toEqual({ kind: 'shell', shell: 'shell-b' })
  })

  it('zeigt einem anderen Projekt nicht die Wahl von A', () => {
    const store = createRightSidebarStore(appData, log)
    store.remember(projectA, { kind: 'session', id: sessionId('s-a'), reading: false })
    expect(store.remembered(projectB)).toBeNull()
  })

  it('vergisst die Wahl mit null und lässt andere Projekte stehen', () => {
    const store = createRightSidebarStore(appData, log)
    store.remember(projectA, { kind: 'shell', shell: 'eins' })
    store.remember(projectB, { kind: 'shell', shell: 'zwei' })
    store.remember(projectA, null)
    expect(store.remembered(projectA)).toBeNull()
    expect(store.remembered(projectB)).toEqual({ kind: 'shell', shell: 'zwei' })
    expect(Object.keys(JSON.parse(readFileSync(file(), 'utf8')) as object)).not.toContain(projectA)
  })

  it('nimmt bei kaputter oder fremder Datei nichts an', () => {
    const store = createRightSidebarStore(appData, log)
    for (const content of [
      '{ kein json',
      '[1,2]',
      JSON.stringify({ [projectA]: 'Session' }),
      JSON.stringify({ [projectA]: { kind: 'file', path: 'a.md' } }),
      JSON.stringify({ [projectA]: { kind: 'session', id: 5, reading: false } }),
      JSON.stringify({ [projectA]: { kind: 'shell', shell: '' } })
    ]) {
      writeFileSync(file(), content)
      expect(store.remembered(projectA)).toBeNull()
    }
  })

  it('schreibt über eine kaputte Datei hinweg wieder eine gültige Wahl', () => {
    writeFileSync(file(), '{ kein json')
    const store = createRightSidebarStore(appData, log)
    store.remember(projectA, { kind: 'shell', shell: 'neu' })
    expect(store.remembered(projectA)).toEqual({ kind: 'shell', shell: 'neu' })
  })
})
